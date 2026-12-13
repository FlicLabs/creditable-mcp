#!/usr/bin/env python3
"""Send one founder-authorized application to Creditable. Python 3.9+, standard library only.

1. Inspect the JSON, material links and optional file privately with the founder.
2. Check locally: python3 creditable-submit.py application.json --file deck.pdf
3. After permission: repeat that command with --send --approved SHA256 --state /private/path/retry.json
   Substitute the digest printed in step 2. Keep the private retry file and the same
   inputs. Repeat an interrupted send with that file. Never use a new file for a retry.

A receipt confirms storage only. Applying creates no commitment. Creditable's proposed
7% equity partnership needs a separate agreement. Provider credits are conditional.
Read https://creditable.vc/agents.md for the format, limits and privacy details.
"""
import argparse
import hashlib
import hmac
import http.client
import json
import os
import re
import secrets
import stat
import sys
import uuid
from pathlib import Path
from urllib.parse import urlsplit

CHUNK = 3 * 1024 * 1024
LIMIT = 8 * CHUNK
HOST = "creditable.vc"
ROUTE = "/api/v1/submissions"


class Problem(Exception):
    """Safe to display. Never print private inputs or raw server responses."""


def encoded(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False,
                      allow_nan=False).encode("utf-8")


def unique_fields(pairs):
    out = {}
    for k, v in pairs:
        if k in out:
            raise Problem("Duplicate JSON field. Fix the input before continuing.")
        out[k] = v
    return out


def fields(obj, allow, require=()):
    if not isinstance(obj, dict) or obj.keys() - set(allow) or not set(require) <= obj.keys():
        raise Problem("Missing or unknown field. Check the current /openapi.json contract.")
    return obj


def string(value, limit, minimum=0):
    if not isinstance(value, str) or not minimum <= len(value.strip().encode("utf-16-le")) // 2 <= limit:
        raise Problem("Check the required text fields and lengths against /openapi.json.")
    return value.strip()


def link(value):
    url = urlsplit(string(value, 2000, 1))
    if (url.scheme not in ("http", "https") or not url.hostname or url.username is not None
            or url.password is not None or any(c.isspace() for c in value)):
        raise Problem("Use HTTP(S) links without credentials or whitespace.")


def validate(a):
    required = ["applicant", "project", "submitted_by", "consent"]
    fields(a, required + ["materials", "context", "source", "community"], required)
    by = fields(a["submitted_by"], ["type", "name", "founder_authorized"], ["type", "founder_authorized"])
    consent = fields(a["consent"], ["review_and_contact"], ["review_and_contact"])
    if by["type"] != "agent" or by["founder_authorized"] is not True or consent["review_and_contact"] is not True:
        raise Problem("Only use this agent client with the founder's explicit review and contact permission.")
    string(by.get("name", ""), 200)
    applicant = fields(a["applicant"], ["name", "email"], ["name", "email"])
    string(applicant["name"], 200, 1)
    email = string(applicant["email"], 254, 3)
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise Problem("Check the founder's email address.")
    project = fields(a["project"], ["name", "summary", "website"], ["name", "summary"])
    string(project["name"], 200, 1)
    string(project["summary"], 8000, 10)
    if "website" in project:
        link(project["website"])
    for section, limits in (("source", {"platform": 200, "medium": 100, "campaign": 200, "referrer": 300}),
                            ("context", {"stage": 100, "sector": 200, "country": 100})):
        for k, v in fields(a.get(section, {}), limits).items():
            string(v, limits[k])
    if a.get("source", {}).get("platform", "").strip() == "release_test":
        raise Problem("Choose an authentic source label or leave it out.")
    materials = a.get("materials", [])
    if not isinstance(materials, list) or len(materials) > 10:
        raise Problem("Include at most 10 approved material links.")
    for item in materials:
        fields(item, ["type", "url"], ["type", "url"])
        if item["type"] not in ("deck", "demo", "video", "other"):
            raise Problem("Check material types in /openapi.json.")
        link(item["url"])
    group = fields(a.get("community", {}), ["inspiration", "referred_by", "group_code",
                                           "credit_program", "email_invitation", "interests"])
    string(group.get("inspiration", ""), 800)
    for key, n in (("referred_by", 24), ("group_code", 16)):
        if key in group and not re.fullmatch("[a-f0-9]{%d}" % n, string(group[key], n, n)):
            raise Problem("Check the invitation or group code.")
    wants = group.get("interests", [])
    choices = ("cohort", "hackathon", "credits", "network", "ai_plan")
    if (not isinstance(wants, list) or any(x not in choices for x in wants)
            or len(set(wants)) != len(wants) or type(group.get("email_invitation", False)) is not bool):
        raise Problem("Check community interests and opt-ins.")
    if "credit_program" in group and ("credits" not in wants or not re.fullmatch(
            "[a-z0-9_-]+", string(group["credit_program"], 64, 1))):
        raise Problem("Check the credit program ID and founder's request for help.")


def read_input(path, limit):
    if not path.is_file():
        raise Problem("Choose a regular local file.")
    with path.open("rb") as f:
        data = f.read(limit + 1)
    if not data or len(data) > limit:
        raise Problem("File empty or over the size limit. Use an approved link for larger files.")
    return data


def check_inputs(application, attachment):
    a = json.loads(read_input(application, 65536).decode("utf-8"), object_pairs_hook=unique_fields)
    validate(a)
    body = encoded(a)
    if len(body) > 64000:
        raise Problem("Reduce application JSON to 64,000 bytes.")
    raw, mime, name = b"", None, None
    if attachment:
        raw = read_input(attachment, LIMIT)
        if raw.startswith(b"%PDF-") and b"%%EOF" in raw[-4096:]:
            mime, name = "application/pdf", "deck.pdf"
        elif raw.startswith(b"\x89PNG\r\n\x1a\n") and len(raw) <= CHUNK:
            mime, name = "image/png", "material.png"
        elif raw.startswith(b"\xff\xd8\xff") and len(raw) <= CHUNK:
            mime, name = "image/jpeg", "material.jpg"
        else:
            raise Problem("Use a complete PDF up to 24 MiB, or a PNG or JPEG up to 3 MiB.")
    sha = hashlib.sha256(raw).hexdigest()
    review = hashlib.sha256(encoded([HOST, ROUTE, hashlib.sha256(body).hexdigest(), name, sha])).hexdigest()
    return a, body, raw, mime, name, sha, review


def key_for(path, approved):
    # Create exclusively. On retry require the same digest, a regular file and the same owner.
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
    try:
        fd = os.open(path, flags, 0o600)
    except FileExistsError:
        if path.is_symlink() or not path.is_file():
            raise Problem("Use a private regular file for retry state.")
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)
        with os.fdopen(os.open(path, flags), "rb") as f:
            info = os.fstat(f.fileno())
            if (not stat.S_ISREG(info.st_mode) or info.st_size > 1024 or
                    (os.name == "posix" and (info.st_mode & 0o077 or info.st_uid != os.getuid()))):
                raise Problem("Retry state must be a private file owned by you.")
            saved = fields(json.load(f, object_pairs_hook=unique_fields), ["approved", "key"], ["approved", "key"])
        if saved["approved"] != approved:
            raise Problem("Inputs differ from the saved request. Restore the original inputs to retry.")
        key = uuid.UUID(saved["key"])
        if key.version != 4 or str(key) != saved["key"]:
            raise Problem("Retry state is invalid. Do not create another submission.")
        return str(key)
    key = str(uuid.uuid4())
    with os.fdopen(fd, "wb") as f:
        f.write(encoded({"key": key, "approved": approved}))
        f.flush()
        os.fsync(f.fileno())
    return key


def make_request(body, raw, mime, name, sha, i):
    if not raw:
        return "application/json", body
    boundary = "creditable-" + secrets.token_hex(24)
    lines = []
    def part(label, kind, value, filename=None):
        attrs = 'name="' + label + '"'
        if filename:
            attrs += '; filename="' + filename + '"'
        lines.extend([("--" + boundary).encode(), ("Content-Disposition: form-data; " + attrs).encode(),
                      ("Content-Type: " + kind).encode(), b"", value])
    part("application", "application/json", body)
    if len(raw) > CHUNK:
        part("deckPart", "application/json", encoded({"size": len(raw), "index": i, "sha256": sha}))
    part("attachment", mime, raw[i*CHUNK:(i+1)*CHUNK], name)
    lines.extend([("--" + boundary + "--").encode(), b""])
    return "multipart/form-data; boundary=" + boundary, b"\r\n".join(lines)


def send_one(kind, data, key):
    # Direct TLS and a fixed destination. Never follow redirects or echo a rejected response.
    conn = http.client.HTTPSConnection(HOST, timeout=90)
    try:
        conn.request("POST", ROUTE, data, {"Content-Type": kind, "Idempotency-Key": key,
                                          "User-Agent": "Creditable-Founder-Client/1.0"})
        r = conn.getresponse()
        if r.status not in (200, 201, 202):
            retry = r.getheader("Retry-After", "")
            advice = "Retry unchanged after " + retry + " seconds." if re.fullmatch(r"\d{1,6}", retry) else "Check /agents.md. Keep the same state for a retry."
            raise Problem("No confirmed receipt (HTTP %d). %s" % (r.status, advice))
        return r.status, json.loads(r.read(8193), object_pairs_hook=unique_fields)
    finally:
        conn.close()


def deliver(inputs, key):
    _, body, raw, mime, name, sha, _ = inputs
    count = max(1, (len(raw) + CHUNK - 1) // CHUNK)
    for i in range(count):
        code, result = send_one(*make_request(body, raw, mime, name, sha, i), key)
        if (code == 202 and i + 1 < count and result.get("status") == "uploading"
                and result.get("saved") is False and result.get("nextPart") == i + 1):
            continue
        if ((code == 201 and i + 1 == count or code == 200 and result.get("replayed") is True)
                and result.get("saved") is True and result.get("status") == "received"
                and result.get("intake_type") == "startup_submission"
                and re.fullmatch(r"CR-[A-F0-9]{12}", result.get("reference", ""))):
            return {k: result[k] for k in ("saved", "reference", "status", "intake_type")}
        raise Problem("Unexpected response. No confirmed receipt. Retry with unchanged inputs and state.")
    raise Problem("No confirmed receipt.")


def run(argv=None):
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("application", type=Path)
    cli.add_argument("--file", type=Path)
    cli.add_argument("--send", action="store_true")
    cli.add_argument("--approved", help="Exact digest from a founder-approved local check.")
    cli.add_argument("--state", type=Path, help="Private retry file, never shared or committed.")
    args = cli.parse_args(argv)
    try:
        inputs = check_inputs(args.application, args.file)
        a, _, raw, mime, _, _, approved = inputs
        if not args.send:
            print(json.dumps({"mode": "local_check", "sent": False, "approved_digest": approved,
                              "links": len(a.get("materials", [])), "attachment_type": mime,
                              "attachment_bytes": len(raw), "community_options": sorted(a.get("community", {}))}))
            return 0
        if not args.state or not args.approved or not hmac.compare_digest(approved, args.approved):
            raise Problem("Run a local check first. After founder approval supply --approved and --state.")
        domain = a["applicant"]["email"].strip().lower().rsplit("@", 1)[1]
        if domain in ("example.com", "example.org", "example.net") or domain.endswith((".invalid", ".example", ".test", ".localhost")):
            raise Problem("Sample addresses cannot be submitted.")
        print(json.dumps(deliver(inputs, key_for(args.state, approved))))
        return 0
    except Problem as exc:
        print(str(exc), file=sys.stderr)
    except (OSError, ValueError, KeyError, TypeError, AttributeError, RecursionError, http.client.HTTPException):
        print("No confirmed receipt. Check inputs, private retry state and connection. Keep the same retry file.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(run())

"""Offline tests for the downloadable client. No outgoing socket is allowed."""
import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from email.parser import BytesParser
from email.policy import default

HERE = Path(__file__).resolve()
path = HERE.parents[1] / "creditable-submit.py"
spec = importlib.util.spec_from_file_location("client", path)
client = importlib.util.module_from_spec(spec)
spec.loader.exec_module(client)

receipt = {"saved": True, "status": "received", "reference": "CR-1234567890AB",
           "intake_type": "startup_submission", "invite_code": "1"*24}


class ClientTest(unittest.TestCase):
    def setUp(self):
        guard = patch("socket.socket.connect", side_effect=AssertionError("network disabled"))
        guard.start()
        self.addCleanup(guard.stop)
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.app = self.root / "application.json"
        self.deck = self.root / "confidential filename.pdf"
        self.state = self.root / "retry.json"
        self.a = {"applicant": {"name": "Private Name", "email": "builder@offline.local"},
                  "project": {"name": "Test project", "summary": "Private founder instructions for the test."},
                  "consent": {"review_and_contact": True},
                  "submitted_by": {"type": "agent", "founder_authorized": True},
                  "materials": [{"type": "demo", "url": "https://example.invalid/app"}],
                  "community": {"interests": ["cohort", "credits"], "credit_program": "aws"}}
        self.app.write_text(json.dumps(self.a))
        self.deck.write_bytes(b"%PDF-1.7\n" + b"x"*client.CHUNK + b"\n%%EOF")
        self.base = [str(self.app), "--file", str(self.deck)]
        self.check = client.check_inputs(self.app, self.deck)[-1]
        self.approve = self.base + ["--send", "--approved", self.check, "--state", str(self.state)]

    def execute(self, args, expected=1):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            self.assertEqual(client.run(args), expected)
        for value in ("Private Name", "builder@", "Private founder", "example.invalid", "confidential filename", "invite_code"):
            self.assertNotIn(value, out.getvalue() + err.getvalue())
        return json.loads(out.getvalue()) if out.getvalue() else err.getvalue()

    def test_private_by_default(self):
        with patch.object(client, "send_one") as send:
            r = self.execute(self.base, 0)
            self.assertFalse(r["sent"])
            self.assertEqual(r["approved_digest"], self.check)
            for args in [self.base+["--send"], self.approve[:-2], self.base+["--send","--approved","a"*64,"--state",str(self.state)]]:
                self.execute(args)
            self.assertFalse(self.state.exists())
            send.assert_not_called()

    def test_required_consent_unknown_fields_and_samples(self):
        with patch.object(client, "send_one") as send:
            for delta in [
                {"submitted_by": {"type": "agent", "founder_authorized": 1}},
                {"submitted_by": {"type":"founder"}}, {"consent":{"review_and_contact":False}},
                {"community":{"friend_email":"example.invalid"}}, {"source":{"platform":"release_test"}},
                {"materials":[{"type":"deck","url":"https://a:secret@example.invalid"}]},
                {"community":{"credit_program":"aws"}}, {"unapproved":"sensitive"},
            ]:
                self.app.write_text(json.dumps({**self.a, **delta}))
                self.execute(self.base)
            self.a["applicant"]["email"]="name@example.com"
            self.app.write_text(json.dumps(self.a))
            self.approve[-3]=client.check_inputs(self.app,self.deck)[-1]
            self.execute(self.approve)
            self.assertFalse(self.state.exists())
            self.app.write_text('{"applicant":1,"applicant":2}')
            self.execute(self.base)
            send.assert_not_called()

    def test_changed_input_cannot_reuse_digest_or_previous_state(self):
        with patch.object(client, "send_one", side_effect=OSError()) as send:
            self.execute(self.approve)
            self.assertTrue(self.state.exists())
            before=self.state.read_bytes()
            self.deck.write_bytes(b"%PDF-1.7\nnew\n%%EOF")
            self.execute(self.approve)
            self.approve[-3]=client.check_inputs(self.app,self.deck)[-1]
            self.execute(self.approve)
            self.assertEqual(before, self.state.read_bytes())
            self.assertEqual(send.call_count, 1)

    def test_split_payload_receipt_and_lost_acknowledgement(self):
        sends=[]
        def mock(kind, data, key):
            idx=len(sends)
            self.assertLess(len(data), 4*1024*1024)
            self.assertNotIn(b"confidential filename",data)
            headers=("Content-Type: "+kind+"\r\nMIME-Version: 1.0\r\n\r\n").encode()
            obj=BytesParser(policy=default).parsebytes(headers+data)
            values={p.get_param("name",header="content-disposition"): p.get_payload(decode=True) for p in obj.iter_parts()}
            self.assertEqual(json.loads(values["application"]), self.a)
            info=json.loads(values["deckPart"])
            self.assertEqual(info["index"],idx%2)
            self.assertEqual(info["sha256"],hashlib.sha256(self.deck.read_bytes()).hexdigest())
            self.assertEqual(info["size"],self.deck.stat().st_size)
            sends.append((key,values["attachment"]))
            if idx%2==0:
                return (202,{"status":"uploading","saved":False,"nextPart":1})
            if idx==1:
                raise OSError()
            return (200,dict(receipt,replayed=True))
        with patch.object(client,"send_one",side_effect=mock):
            self.execute(self.approve)
            self.assertEqual(self.execute(self.approve,0)["reference"],receipt["reference"])
        self.assertEqual(len(set(k for k,b in sends)),1)
        self.assertEqual(b"".join(b for k,b in sends[:2]),self.deck.read_bytes())
        state=json.loads(self.state.read_text())
        self.assertEqual(set(state),{"approved","key"})
        self.assertEqual(state["key"],sends[0][0])
        if os.name=="posix":
            self.assertEqual(self.state.stat().st_mode&0o077,0)

    def test_untrusted_state_and_server_responses(self):
        for result in [(201,receipt),(200,receipt),(202,{"saved":False,"nextPart":4}),
                       (200,dict(receipt,replayed=True,reference="bad")),(302,receipt)]:
            with patch.object(client,"send_one",return_value=result):
                self.execute(self.approve)
        with patch.object(client,"send_one") as send:
            if os.name=="posix":
                self.state.chmod(0o644)
                self.execute(self.approve)
                self.state.unlink()
                self.state.symlink_to(self.app)
                self.execute(self.approve)
            send.assert_not_called()

    def test_single_json_small_images_and_file_limit(self):
        for n,prefix in enumerate([b"", b"\xff\xd8\xff", b"\x89PNG\r\n\x1a\n", b"%PDF-1.4\n%%EOF"]):
            with patch.object(client,"send_one",return_value=(201,receipt)) as send:
                self.deck.write_bytes(prefix)
                args=self.base if n else self.base[:1]
                digest=self.execute(args,0)["approved_digest"]
                self.assertTrue(self.execute(args+["--send","--approved",digest,"--state",str(self.root/str(n))],0)["saved"])
                kind,body,_=send.call_args[0]
                if not n:
                    self.assertEqual(kind,"application/json")
                    self.assertEqual(json.loads(body),self.a)
                else:
                    self.assertNotIn(b"deckPart",body)
                    self.assertIn(prefix,body)
        for content in (b"", b"fake", b"%PDF-1.4", b"\xff\xd8\xff"+b"0"*client.CHUNK):
            self.deck.write_bytes(content)
            self.execute(self.base)
        with self.deck.open("wb") as f:
            f.truncate(client.LIMIT+1)
        self.execute(self.base)

    def test_fixed_tls_host_no_redirect_or_body_disclosure(self):
        with patch.object(client.http.client,"HTTPSConnection") as connect:
            conn=connect.return_value
            conn.getresponse.return_value.status=307
            conn.getresponse.return_value.getheader.return_value=""
            self.execute(self.approve)
            connect.assert_called_once_with("creditable.vc",timeout=90)
            self.assertEqual(conn.request.call_args[0][:2],("POST","/api/v1/submissions"))
            self.assertEqual(conn.request.call_count,1)
            conn.getresponse.return_value.read.assert_not_called()
            conn.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()

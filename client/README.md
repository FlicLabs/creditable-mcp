# Apply to Creditable with an approved file

The [founder form](https://creditable.vc/apply) accepts any project worldwide. Applying is free. Selected builders can receive a funded $200/month AI plan, a private network and help seeking provider credits under a separate 7% equity agreement. Providers decide credit awards. There is no advertised cash grant. Applying creates no commitment.

Use this client for **one founder-authorized submission**. No API key or package installation is needed. It runs with Python 3.9 or newer. The client can send JSON alone, up to ten authorized links in the JSON, and one optional PDF up to 24 MiB or PNG or JPEG up to 3 MiB. A file is never required.

## Try the local check

From the client directory, inspect [the code](creditable-submit.py). Use the checksum to check that your copy matches the [published file](https://creditable.vc/downloads/creditable-submit.py).

```sh
shasum -a 256 -c creditable-submit.sha256
python3 -B tests/test_submit_client.py
python3 creditable-submit.py example.json
```

The sample includes a reserved email address that cannot be submitted by this client. The sample flags only demonstrate the JSON shape. They do not authorize a real application. The local check reads your files, makes no network requests and writes no state. It prints a digest and file and link counts. The server applies the full [published schema](https://creditable.vc/openapi.json) when you send.

## Prepare a real application

1. Work in a private folder outside this repository. Keep the founder's files, email, retry state, reference and any invite code out of shared logs, command-line arguments, issues and version control.
2. Show the founder the exact JSON, each link and the file. Ask for permission to send those materials to Creditable for private review and follow-up. Fill in `submitted_by.type` as `agent`. Set `founder_authorized` and `consent.review_and_contact` to true only with permission. Confirm every optional interest separately. See [the field guide](https://creditable.vc/agents.md).
3. Check the exact files locally. Omit `--file` for JSON and links only.

```sh
python3 creditable-submit.py /private/folder/application.json --file /private/folder/deck.pdf
```

4. Only after the founder approves those exact inputs, repeat the check with `--send --approved DIGEST --state /private/folder/retry.json`. Replace DIGEST with the local result's `approved_digest` and use your own private paths. The digest detects changed inputs. It cannot establish consent.
5. Save the returned reference privately. A receipt means the application was saved for review. Selection, funding, credits and cohort placement are separate decisions.

## Retry without duplicates

The state file contains a UUID and the approved digest. It is created before sending. Keep it alongside the private application and limit access to the operator. On POSIX systems the client creates it with owner-only permissions. On other systems use an account-private folder.

If the connection fails, repeat the same command with the same files and state. Respect any retry interval. A changed file requires a new review with the founder. Check whether the original was saved before making another application. Never generate a fresh state path to recover a lost response.

The destination is fixed to [Creditable's API](https://creditable.vc/agents#upload), with no redirects. The client replaces the original filename with a generic name. Large PDFs travel in 3 MiB parts. HTTP 202 acknowledges a partial upload. Only a saved receipt with a reference counts. No application, deck or invitation is made public. To request a correction or deletion, email jack@creditable.vc with the reference.

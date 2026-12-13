# Serandib enquiry register

**Status — prepared for owner review. The Drive integration has not been installed or verified against Google.** The browser sends a per-enquiry XLSX with its normal multipart FormSubmit request. This separate, private Apps Script reads the copies arriving in the designated owner's Gmail and maintains one Excel file in that account's My Drive. There is no public script endpoint.

## Owner setup

1. Confirm delivery to both addresses first. Submit a fictional enquiry from the live consultation page, complete the CAPTCHA and follow any FormSubmit activation instructions at the primary address. After activation, submit another test. Confirm the CC copy contains the original Excel attachment. Check the actual sender, subject, signed domain and attachment filename. The importer requires a FormSubmit message signed by formsubmit.co, the configured subject and the original filename. If any differs, review the actual authenticated message before adapting the matching rules.
2. In a private, standalone Google Apps Script project signed in as the designated owner, copy Code.gs. In project settings, show the manifest and use appsscript.json. Enable Gmail, Drive and Sheets APIs if the linked Cloud project needs them. Do not deploy as a web app or share the project. No public link to the register is needed.
3. Review the Google consent screen. Gmail read-only is a mailbox-wide permission. This code searches for matching FormSubmit emails from the last 30 days. Other scopes allow creating and updating app files, a time trigger and a request to the Google Drive export API. The script does not send mail. Authorise only if those permissions are acceptable.
4. Run install once. It checks the owner, imports available copies and schedules a sync every ten minutes. Verify the private source spreadsheet and Serandib Enquiries.xlsx in My Drive. Confirm both have restricted sharing. The first run can produce an empty file if email delivery is pending.
5. Send a fictional enquiry with Sinhala text and a phone number beginning with +. Verify one complete row, rerun syncEnquiries and verify it is not duplicated. Check the same XLSX file updates on a second submission. Confirm all expected rows before relying on the register.

## Operations

The source spreadsheet is authoritative. Direct Excel edits are overwritten. Google export size limits and Apps Script quotas apply. Monitor execution errors and reconcile against the inbox. The script ignores messages outside the search window. Failed attachment checks require review. A provider that removes attachments or a submission without JavaScript cannot populate this register. Browser-generated files contain untrusted customer input. Cells are imported as literal values. Sender authentication identifies the mail service, not the person submitting the form.

To stop, remove the trigger and revoke access. For deletion requests, address both mailboxes, the source sheet, Excel file, copies and trash. Remove the matching mail from the search set before deleting its row, then set the script property pending to 1 and run syncEnquiries to regenerate Excel.

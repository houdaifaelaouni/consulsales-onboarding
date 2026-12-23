/** Short codes travel in the address after a form is sent, and are turned into words here. Unknown codes show nothing. */
export const OK: Record<string, string> = {
  saved: "Saved.", added: "Added.", deleted: "Deleted.", note: "Note added.", paid: "Marked as paid.", checked: "Website checked.", answered: "Marked as answered.", access: "Access saved.", imported: "Import finished: {n}.",
};
export const ERRORS: Record<string, string> = {
  failed: "That did not save. Try again.", no_access: "Your account cannot open that page. Ask the admin for access.", demo: "This is the demo, so nothing was saved.",
  name: "Add a first name.", email: "That email address is not complete.", contact: "Add an email, a phone number or a LinkedIn link.", link: "That link is not complete. Use the form example.com.", amount: "Write amounts as numbers, for example 1200.", date: "That date is not valid.",
  duplicate: "Another lead already has this email.", lost_reason: "Write why it was lost.", flags: "Tick at least one QIE reason.",
  gate: "This stage needs the 4 gate fields first: monthly revenue, how they get clients now, client value, and 48-hour approvals.",
  bant: "Terms are locked. The BANT score is not high enough yet. Score the call, or write a reason to go ahead anyway.",
  qie: "This call is marked QIE, so it cannot be won. Change the audit first.", tier: "Choose a tier before marking it as won.",
  file: "Choose a CSV file with an Email column, up to 2 MB.", no_user: "Nobody has signed up with that email yet. Ask them to create an account first.", self: "You cannot change your own access.", no_sitemap: "Could not read the website's sitemap.xml. Check the address in Settings.",
};

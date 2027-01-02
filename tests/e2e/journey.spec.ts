import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});

const csv = ["UPC,Description,Department,Foodstampable,Sales", "041000000010,WHT BREAD 20Z,GROCERY,TRUE,10", "041000000027,COCA COLA 20Z,GROCERY,TRUE,20.50", "041000000034,LAYS POT CHIPS,SNACKS,FALSE,30.25", "041000000041,MISC 4417,GROCERY,TRUE,1", "041000000058,MARLBORO RED KS,TOBACCO,FALSE,99", ""].join("\r\n");
async function addShop(page: Page, state = "Indiana") {
  await page.getByLabel("Store name").fill("Main Street");
  await page.getByLabel("State").selectOption({ label: state });
  await page.getByRole("button", { name: "Add store" }).click();
  await expect(page.getByRole("heading", { name: "Main Street" })).toBeVisible();
}
async function addList(page: Page, name = "register.csv", data = csv) {
  await page.getByLabel("Item list from your register").setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(data) });
  await page.getByRole("button", { name: /Upload/ }).click();
  await expect(page.getByRole("heading", { name: "Is this right?" })).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Check my items" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

test("fix a list from upload to register", async ({ page, browser }) => {
  await signUp(page);
  await addShop(page);
  await addList(page);
  const url = page.url();
  await expect(page.getByText("LAYS POT CHIPS").first()).toBeVisible();
  await expect(page.getByText("$30.25", { exact: true })).toBeVisible();
  await page.getByText("Why for LAYS").click();
  await expect(page.getByRole("link", { name: /Indiana Smart SNAP/ })).toHaveAttribute("href", /^https:\/\/www\.in\.gov\//);
  await checkPage(page);

  await page.getByRole("link", { name: "Needs a look" }).click();
  await page.getByLabel("What is it?").selectOption({ label: "Soda" });
  await page.getByRole("button", { name: "Save answer" }).click();
  await expect(page.getByRole("link", { name: "Needs a look 0" })).toBeVisible();
  await page.getByRole("link", { name: "Allowed but barred 2" }).click();
  await page.getByLabel("Change it: MISC 4417").click();
  await expect(page.getByRole("heading", { name: "2 flags to change" })).toBeVisible();

  await page.getByRole("button", { name: "Approve changes" }).click();
  await page.getByRole("button", { name: "Yes, approve changes" }).click();
  await expect(page.getByRole("heading", { name: "2 changes approved" })).toBeVisible();
  await checkPage(page);
  const got = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download the fixed file" }).click();
  expect(readFileSync(await (await got).path(), "utf8")).toBe(csv.replace("20Z,GROCERY,TRUE,20", "20Z,GROCERY,FALSE,20").replace("CHIPS,SNACKS,FALSE", "CHIPS,SNACKS,TRUE"));

  // The dealer opens the link without an account.
  await page.getByRole("button", { name: "Make a link" }).click();
  const link = await page.locator("code").innerText();
  const other = await browser.newContext(), dealer = await other.newPage();
  expect((await dealer.goto(link))!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(dealer.getByRole("heading", { name: "SNAP flag changes for Main Street" })).toBeVisible();
  await expect(dealer.getByRole("cell", { name: "041000000027" })).toBeVisible();
  await checkPage(dealer);
  await dealer.getByLabel("Your name").fill("Dana");
  await dealer.getByRole("button", { name: "It is in the register" }).click();
  await expect(dealer.getByText("Dana marked this as loaded")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Dana loaded it into the register")).toBeVisible();
  await page.getByRole("button", { name: "Switch off" }).click();
  await expect(page.getByRole("button", { name: "Make a link" })).toBeVisible();
  expect((await dealer.goto(link))!.status()).toBe(404);
  await other.close();

  await page.getByRole("link", { name: "Printed list" }).click();
  await expect(page.getByRole("heading", { name: "SNAP flags to change at Main Street" })).toBeVisible();
  await checkPage(page);
  await page.goto(url);
  await page.getByRole("button", { name: "Reopen list" }).click();
  await page.getByRole("button", { name: "Yes, reopen list" }).click();
  await expect(page.getByRole("heading", { name: "2 flags to change" })).toBeVisible();
  // The file of the approval stays, as it was.
  await expect(page.getByRole("heading", { name: "Earlier approvals" })).toBeVisible();
  await expect(page.getByText("Approval 1: 2 changes, approved by Owner on")).toBeVisible();
  await checkPage(page);
  const old = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download the file of approval 1" }).click();
  const first = await old; expect(first.suggestedFilename()).toBe("register-snap-approval-1.csv");
  expect(readFileSync(await first.path(), "utf8")).toBe(csv.replace("20Z,GROCERY,TRUE,20", "20Z,GROCERY,FALSE,20").replace("CHIPS,SNACKS,FALSE", "CHIPS,SNACKS,TRUE"));

  // Next week's list, pasted. The answer about MISC 4417 is still there and only the new item is new.
  await page.goto("/app");
  await page.getByText("Add a list").click();
  await page.getByRole("button", { name: "Paste rows instead" }).click();
  await page.getByLabel("Paste rows").fill(`${csv}041000000065,HRSH KIT KAT KS,CANDY,TRUE,3\n`);
  await page.getByRole("button", { name: "Upload new list" }).click();
  await page.getByRole("button", { name: "Check my items" }).click();
  await page.getByRole("link", { name: "New since last list 1" }).click();
  await expect(page.getByText("HRSH KIT KAT KS").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Needs a look 0" })).toBeVisible();

  await openMenu(page);
  await page.getByRole("link", { name: "Answers" }).click();
  await expect(page.getByText("MISC 4417").first()).toBeVisible();
  await checkPage(page);
  await openMenu(page);
  await page.getByRole("link", { name: "Look up an item" }).click();
  await page.getByLabel("Barcode or name").fill("041000000041");
  await page.keyboard.press("Enter");
  await expect(page.getByText("SNAP not allowed")).toBeVisible();
  await expect(page.getByText("Owner answered this before")).toBeVisible();
  await checkPage(page);
});

test("a hot rotisserie chicken is asked about, and the page shows the law", async ({ page }) => {
  await page.goto("/states/US");
  await expect(page.getByRole("link", { name: /7 CFR 271.2/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /H\.R\. 11270/ })).toHaveAttribute("href", /^https:\/\/www\.govinfo\.gov\//);
  await checkPage(page);
  await page.goto("/help");
  await expect(page.getByRole("heading", { name: "Can SNAP buy a hot rotisserie chicken?" })).toBeVisible();
  await checkPage(page);
  await signUp(page);
  await addShop(page, "Georgia");
  await page.goto("/app/check?q=ROTISS+CHKN");
  await expect(page.getByText("Needs a look", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Yes" }).check();
  await page.getByRole("button", { name: "Save answer" }).click();
  await expect(page.getByText("Is it allowed for SNAP?")).toBeVisible();
  await expect(page.getByText("signed on December 23, 2026")).toBeVisible();
  await checkPage(page);
  await page.getByRole("radio", { name: "Allowed", exact: true }).check();
  await page.getByRole("button", { name: "Save answer" }).click();
  await expect(page.getByText("SNAP allowed", { exact: true })).toBeVisible();
  await checkPage(page);
});

test("a file we can't read says why", async ({ page }) => {
  await signUp(page);
  await addShop(page, "Ohio");
  await page.getByLabel("Item list from your register").setInputFiles({ name: "old.csv", mimeType: "text/csv", buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]) });
  await page.getByRole("button", { name: "Upload item list" }).click();
  await expect(page.getByRole("alert").filter({ hasText: ".xlsx" })).toBeVisible();
});

test("the shelf turns to the state's rule and takes your own item", async ({ page }) => {
  await page.goto("/");
  const flag = (name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });
  await expect(flag("HRSH KIT KAT KS")).toContainText("No");
  await page.getByRole("radio", { name: "Idaho" }).check();
  await expect(flag("HRSH KIT KAT KS")).toContainText("Yes");
  await expect(flag("COCA COLA 20Z")).toContainText("No");
  await page.getByLabel("Another state").selectOption({ label: "Ohio" });
  await expect(flag("COCA COLA 20Z")).toContainText("Yes");
  await expect(flag("BRKFST BURRITO")).toContainText("Look");
  await flag("COCA COLA 20Z").click();
  await expect(page.getByRole("heading", { name: "COCA COLA 20Z, Ohio" })).toBeVisible();
  await page.getByLabel("Your item").fill("TROLLI SOUR PEACH RINGS");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByRole("heading", { name: "TROLLI SOUR PEACH RINGS, Ohio" })).toBeVisible();
  await page.getByRole("radio", { name: "Florida" }).check();
  await expect(page.getByText("SNAP not allowed", { exact: true })).toBeVisible();
  await checkPage(page);
});

test("the shelf works without scripts", async ({ browser }) => {
  const c = await browser.newContext({ javaScriptEnabled: false }), page = await c.newPage();
  await page.goto("/");
  await page.getByRole("radio", { name: "Virginia" }).check();
  await page.getByLabel("Your item").fill("TROLLI SOUR GUMMY WRMS");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByRole("heading", { name: "TROLLI SOUR GUMMY WRMS, Virginia" })).toBeVisible();
  await c.close();
});

test("on a phone the links are behind one Menu button", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the sample store" }).first().click();
  await page.waitForURL("**/app");
  for (const path of ["/", "/app"]) {
    await page.goto(path);
    const button = page.getByRole("button", { name: "Menu", exact: true });
    if (info.project.name !== "phone") { await expect(button).toBeHidden(); continue; }
    expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80);
    await button.click(); await checkPage(page);
    await page.keyboard.press("Escape"); await expect(button).toBeFocused();
  }
});

test("write to us", async ({ page }) => {
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam");
  await page.getByLabel("Email").fill("sam@example.com");
  await page.getByLabel("Message").fill("Do you cover Texas?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Your message is saved")).toBeVisible();
  expect(lastMail("site owner")).toContain("Do you cover Texas?");
});

test("sign up, work, upload, invite, reset, export and delete", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  const email = await signUp(page);
  await addShop(page);

  // Invite a colleague, who joins from the link in the message.
  const guest = newEmail("guest");
  await openMenu(page);
  await page.getByRole("link", { name: "Workspace" }).click();
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext();
  const theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest");
  await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.getByRole("heading", { name: "Main Street" })).toBeVisible();
  await theirs.goto("/app/settings");
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  // The zone came from the browser when the workspace was made. Only an owner can change it.
  const here = page.url(), zone = page.getByRole("combobox", { name: "Time zone" });
  await page.goto("/app/settings"); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles"); await page.goto(here); await theirs.reload();
  await expect(theirs.getByText("Pacific. An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  // Once a list is approved, the colleague can't delete it. The owner can, and is told what goes.
  await page.goto("/app"); await addList(page); const list = page.url();
  await theirs.goto(list); await expect(theirs.getByRole("button", { name: "Delete list" })).toBeVisible();
  await page.getByRole("button", { name: "Approve changes" }).click(); await page.getByRole("button", { name: "Yes, approve changes" }).click();
  await expect(page.getByRole("heading", { name: "2 changes approved" })).toBeVisible();
  await theirs.reload(); await expect(theirs.getByText("This list was approved, so it is kept. Only an owner can delete it. Ask Owner.")).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Delete list" })).toHaveCount(0); await checkPage(theirs);
  await page.getByRole("button", { name: "Delete list" }).click(); await expect(page.getByText(/^Delete .*, its record and the file of every approval\?/)).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: "Yes, delete list" }).click(); await page.waitForURL("**/app"); expect((await theirs.goto(list))!.status()).toBe(404);
  await other.close();

  // Forget the password, reset it from the message, and find the work still there.
  await openMenu(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/");
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  await expect(page.getByRole("heading", { name: "Main Street" })).toBeVisible();

  await page.goto("/app/history");
  await expect(page.getByText("added a store: Main Street")).toBeVisible();
  await page.goto("/app/settings");
  const zip = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
  expect(errors).toEqual([]);
});

test("try the sample without an account", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the sample store" }).first().click();
  await page.waitForURL("**/app");
  await expect(page.getByText("This is a made-up store")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sample Corner Store" })).toBeVisible();
  await expect(page.getByText("In the register since")).toBeVisible();
  for (const [path, text] of [["/app/answers", "PEACH TEA 20Z"], ["/app/history", "loaded a list into the register"]]) { await page.goto(path); await expect(page.getByText(text)).toBeVisible(); await checkPage(page); }
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  for (const path of ["/", "/how-it-works", "/states", "/states/US", "/states/FL", "/states/ID", "/states/IN", "/states/MT", "/states/OK", "/states/VA", "/pricing", "/method", "/open-data", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(path); await checkPage(page); }
  await signUp(page);
  for (const path of ["/app", "/app/check", "/app/answers", "/app/history", "/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
});

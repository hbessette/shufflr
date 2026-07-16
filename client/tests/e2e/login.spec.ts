import { test, expect } from "@playwright/test";

const existingUser = { username: "user0", password: "pwd0000" };

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
});

// ── Login mode ────────────────────────────────────────────────────────────────

test("shows login form by default", async ({ page }) => {
  await expect(page.getByText("Welcome back")).toBeVisible();
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Confirm Password")).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Log In" })).toBeVisible();
});

test("successful login redirects to home", async ({ page }) => {
  await page.getByLabel("Username").fill(existingUser.username);
  await page.getByLabel("Password", { exact: true }).fill(existingUser.password);
  await page.getByRole("button", { name: "Log In" }).click();
  await page.waitForURL("/");
});

test("login with wrong password shows error", async ({ page }) => {
  await page.getByLabel("Username").fill(existingUser.username);
  await page.getByLabel("Password", { exact: true }).fill("wrongpassword");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.locator(".login-error")).toBeVisible();
  expect(page.url()).toContain("/login");
});

test("login with unknown username shows error", async ({ page }) => {
  await page.getByLabel("Username").fill("nobody_at_all");
  await page.getByLabel("Password", { exact: true }).fill("somepassword");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.locator(".login-error")).toBeVisible();
  expect(page.url()).toContain("/login");
});

test("login with empty fields shows error", async ({ page }) => {
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.getByText("Please enter a username and password")).toBeVisible();
  expect(page.url()).toContain("/login");
});

// ── Toggle mode ───────────────────────────────────────────────────────────────

test("toggle to signup mode shows signup form", async ({ page }) => {
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByText("Create an account")).toBeVisible();
  await expect(page.getByLabel("Confirm Password")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign Up" })).toBeVisible();
});

test("toggle back to login mode hides confirm password", async ({ page }) => {
  await page.getByRole("button", { name: "Sign up" }).click();
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Welcome back")).toBeVisible();
  await expect(page.getByLabel("Confirm Password")).not.toBeVisible();
});

// ── Sign up mode ──────────────────────────────────────────────────────────────

test("successful signup redirects to home", async ({ page }) => {
  const username = "testuser_" + Math.floor(Math.random() * 1_000_000);
  await page.getByRole("button", { name: "Sign up" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill("testpassword");
  await page.getByLabel("Confirm Password").fill("testpassword");
  await page.getByRole("button", { name: "Sign Up" }).click();
  await page.waitForURL("/");
});

test("signup with mismatched passwords shows error", async ({ page }) => {
  await page.getByRole("button", { name: "Sign up" }).click();
  await page.getByLabel("Username").fill("anyuser");
  await page.getByLabel("Password", { exact: true }).fill("password1");
  await page.getByLabel("Confirm Password").fill("password2");
  await page.getByRole("button", { name: "Sign Up" }).click();
  await expect(page.getByText("Passwords don't match")).toBeVisible();
  expect(page.url()).toContain("/login");
});

test("signup with existing username shows error", async ({ page }) => {
  await page.getByRole("button", { name: "Sign up" }).click();
  await page.getByLabel("Username").fill(existingUser.username);
  await page.getByLabel("Password", { exact: true }).fill("anypassword");
  await page.getByLabel("Confirm Password").fill("anypassword");
  await page.getByRole("button", { name: "Sign Up" }).click();
  await expect(page.locator(".login-error")).toBeVisible();
  expect(page.url()).toContain("/login");
});

test("signup with empty fields shows error", async ({ page }) => {
  await page.getByRole("button", { name: "Sign up" }).click();
  await page.getByRole("button", { name: "Sign Up" }).click();
  await expect(page.getByText("Please enter a username and password")).toBeVisible();
});

// ── Password visibility ───────────────────────────────────────────────────────

test("show password toggle reveals password text", async ({ page }) => {
  await page.getByLabel("Password", { exact: true }).fill("mypassword");
  const input = page.getByLabel("Password", { exact: true });
  await expect(input).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(input).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(input).toHaveAttribute("type", "password");
});

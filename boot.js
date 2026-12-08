(() => {
  const isEmailConfirmation =
    new URLSearchParams(window.location.search).has("verify_restaurant") ||
    new URLSearchParams(window.location.search).has("password_reset") ||
    /(^|&)type=(email_change|signup|recovery)(&|$)/.test(window.location.hash.replace(/^#/, ""));
  if (isEmailConfirmation) return;
  const hasAccess = document.cookie
    .split(";")
    .map((value) => value.trim())
    .some((value) => value === "haviko_preview_access=granted");
})();


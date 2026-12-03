// Keep password-reset request behavior separate from the shared login and
// registration handlers; this script runs only on forgot-password.html.
(function initializePasswordResetForm() {
  const form = document.querySelector("#forgot-password-form");

  if (!form) {
    return;
  }

  const message = document.querySelector("#reset-message");
  const submitButton = form.querySelector('button[type="submit"]');

  // Show progress, success, and failure feedback in the accessible status
  // element without navigating away or exposing account-existence details.
  function showMessage(text, state) {
    message.textContent = text;
    message.dataset.state = state;
    message.hidden = false;
  }

  // Validate the email locally, then ask Supabase Auth to send its configured
  // password-recovery email. Supabase project redirect settings determine the
  // destination opened by that email link.
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (submitButton.disabled) {
      return;
    }

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    submitButton.disabled = true;
    showMessage("Sending your reset link...", "pending");

    try {
      if (!window.supabaseClient) {
        throw new Error("Supabase is unavailable. Check that the client scripts loaded.");
      }

      const { error } = await window.supabaseClient.auth.resetPasswordForEmail(
        form.elements.email.value.trim()
      );
      if (error) {
        throw error;
      }

      showMessage("Check your email for a password reset link.", "success");
      submitButton.disabled = false;
    } catch (error) {
      showMessage(`Unable to send the reset link: ${error.message}`, "error");
      submitButton.disabled = false;
    }
  });
})();

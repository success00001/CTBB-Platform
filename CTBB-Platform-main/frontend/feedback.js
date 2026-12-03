// Feedback submission lives in its own script so authentication, validation,
// and the database insert can be reviewed independently from other workflows.
(function initializeFeedbackForm() {
  const form = document.querySelector("#feedback-form");
  const statusMessage = document.querySelector("#feedback-status");

  if (!form || !statusMessage) {
    return;
  }

  const messageInput = form.elements.message;
  const submitButton = form.querySelector('button[type="submit"]');

  // Clear a custom empty-message validation error as soon as the user begins
  // editing, so a corrected message can pass validation on the next submit.
  messageInput.addEventListener("input", () => {
    messageInput.setCustomValidity("");
  });

  // Display feedback in the page and distinguish successful submission from
  // progress or failure using the status element's state for accessible UX.
  function showStatus(message, state) {
    statusMessage.textContent = message;
    statusMessage.dataset.state = state;
    statusMessage.hidden = false;
  }

  // Keep the page private until an active account is confirmed, and preserve a
  // safe return destination when an unauthenticated visitor is sent to login.
  async function verifySession() {
    if (!window.supabaseClient) {
      throw new Error("Supabase is unavailable. Check that the client scripts loaded.");
    }

    const { data, error } = await window.supabaseClient.auth.getSession();
    if (error) {
      throw error;
    }

    if (!data.session || !data.session.user || !data.session.user.id) {
      window.alert("You must be logged in to submit feedback.");
      const loginUrl = new URL("login.html", window.location.href);
      loginUrl.searchParams.set("returnTo", "feedback.html");
      window.location.replace(loginUrl.href);
      return null;
    }

    document.body.hidden = false;
    return data.session.user;
  }

  // Require a non-empty message and a current session before sending feedback
  // to Supabase, attaching user_id from the authenticated session rather than
  // accepting an owner value from the browser form.
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (submitButton.disabled) {
      return;
    }

    if (!form.checkValidity() || messageInput.value.trim().length === 0) {
      if (messageInput.value.trim().length === 0) {
        messageInput.setCustomValidity("Please enter your feedback message.");
      }
      form.reportValidity();
      return;
    }
    messageInput.setCustomValidity("");

    submitButton.disabled = true;
    showStatus("Submitting your feedback...", "pending");

    try {
      const user = await verifySession();
      if (!user) {
        return;
      }

      const { error } = await window.supabaseClient
        .from("feedback")
        .insert({
          message: messageInput.value.trim(),
          user_id: user.id,
        });
      if (error) {
        throw error;
      }

      form.reset();
      showStatus("Thank you. Your feedback has been submitted.", "success");
      submitButton.disabled = false;
    } catch (error) {
      showStatus(`Unable to submit feedback: ${error.message}`, "error");
      submitButton.disabled = false;
    }
  });

  // Run the same session check at page load so the form is not briefly exposed
  // to signed-out visitors before a submission attempt.
  verifySession().catch((error) => {
    window.alert(`Unable to verify your sign-in: ${error.message}`);
    window.location.replace("login.html");
  });
})();

// The admin dashboard checks the authenticated account before revealing any
// feedback data, then provides review and deletion controls for each row.
(function initializeAdminDashboard() {
  const statusMessage = document.querySelector("#admin-status");
  const emptyState = document.querySelector("#admin-empty");
  const tableWrap = document.querySelector("#feedback-table-wrap");
  const tableBody = document.querySelector("#feedback-table-body");
  // This hardcoded address identifies the manually created Supabase admin
  // account; this client-side check only gates the UI and is not an RLS policy.
  const ADMIN_EMAIL = "admin@gmail.com";

  if (!statusMessage || !emptyState || !tableWrap || !tableBody) {
    return;
  }

  // Report errors without presenting a failed query as an empty feedback list.
  function showStatus(message) {
    statusMessage.textContent = message;
    statusMessage.hidden = false;
  }

  // Add database-provided values only as text nodes so feedback messages cannot
  // inject markup or executable content into the administrator's browser.
  function createTextCell(text, className) {
    const cell = document.createElement("td");
    if (className) {
      cell.className = className;
    }
    cell.textContent = text;
    return cell;
  }

  // Format a stored timestamp when available and provide a readable fallback
  // for feedback tables created without a created_at column.
  function formatSubmittedAt(value) {
    if (typeof value !== "string" || value.length === 0) {
      return "Not recorded";
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  // Delete only after the administrator confirms the action; remove its table
  // row only once Supabase has confirmed the database operation succeeded.
  function attachDeleteHandler(button, row, feedback) {
    button.addEventListener("click", async () => {
      if (button.disabled) {
        return;
      }

      if (!window.confirm("Delete this feedback item? This action cannot be undone.")) {
        return;
      }

      button.disabled = true;
      showStatus("Deleting feedback...");

      try {
        const { error } = await window.supabaseClient
          .from("feedback")
          .delete()
          .eq("id", feedback.id);
        if (error) {
          throw error;
        }

        row.remove();
        const hasFeedback = tableBody.children.length > 0;
        tableWrap.hidden = !hasFeedback;
        emptyState.hidden = hasFeedback;
        if (hasFeedback) {
          statusMessage.hidden = true;
        } else {
          showStatus("Feedback deleted.");
        }
      } catch (error) {
        showStatus(`Unable to delete feedback: ${error.message}`);
        button.disabled = false;
      }
    });
  }

  // Create one safe, semantic table row and attach its administrator-only
  // Delete action without using raw HTML templates.
  function createFeedbackRow(feedback) {
    const row = document.createElement("tr");
    row.appendChild(createTextCell(formatSubmittedAt(feedback.created_at)));
    row.appendChild(createTextCell(feedback.user_id || "Not recorded"));
    row.appendChild(createTextCell(feedback.message || "", "feedback-message-cell"));

    const actionCell = document.createElement("td");
    const deleteButton = document.createElement("button");
    deleteButton.className = "button button-delete feedback-delete-button";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", "Delete this feedback item");
    attachDeleteHandler(deleteButton, row, feedback);
    actionCell.appendChild(deleteButton);
    row.appendChild(actionCell);
    return row;
  }

  // Retrieve all feedback only after the caller has passed the admin check.
  // RLS must independently restrict this query to the authorized administrator.
  async function loadFeedback() {
    showStatus("Loading feedback...");

    try {
      const { data, error } = await window.supabaseClient
        .from("feedback")
        .select("*");
      if (error) {
        throw error;
      }
      if (!Array.isArray(data)) {
        throw new Error("The feedback response was not a list.");
      }
      if (data.some((item) => !item || typeof item !== "object" || !item.id)) {
        throw new Error("A feedback item is missing its required id.");
      }

      tableBody.replaceChildren(...data.map(createFeedbackRow));
      statusMessage.hidden = true;
      tableWrap.hidden = data.length === 0;
      emptyState.hidden = data.length > 0;
    } catch (error) {
      tableBody.replaceChildren();
      tableWrap.hidden = true;
      emptyState.hidden = true;
      showStatus(`Unable to load feedback: ${error.message}`);
    }
  }

  // Verify the live Supabase session and its email before exposing the page.
  // This client-side check is a UX gate; it is not a substitute for RLS.
  async function verifyAdminAndLoad() {
    try {
      if (!window.supabaseClient) {
        throw new Error("Supabase is unavailable. Check that the client scripts loaded.");
      }

      const { data, error } = await window.supabaseClient.auth.getSession();
      if (error) {
        throw error;
      }

      const email = data.session && data.session.user && data.session.user.email;
      if (typeof email !== "string" || email.toLowerCase() !== ADMIN_EMAIL) {
        window.alert("Administrator access is required.");
        window.location.replace("index.html");
        return;
      }

      document.body.hidden = false;
      await loadFeedback();
    } catch (error) {
      window.alert(`Unable to verify administrator access: ${error.message}`);
      window.location.replace("index.html");
    }
  }

  void verifyAdminAndLoad();
})();

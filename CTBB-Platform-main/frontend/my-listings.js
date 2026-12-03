// Keep the personal-listings page logic isolated from the shared browse and
// authentication scripts while protecting and managing this user's own rows.
(function initializeMyListingsPage() {
  const listingsGrid = document.querySelector("#my-listings-grid");
  const statusMessage = document.querySelector("#my-listings-status");
  const emptyState = document.querySelector("#my-listings-empty");

  if (!listingsGrid || !statusMessage || !emptyState) {
    return;
  }

  // Report page-level progress and database errors in the accessible status
  // region without hiding errors behind a success-shaped empty state.
  function showStatus(message) {
    statusMessage.textContent = message;
    statusMessage.hidden = false;
  }

  // Use textContent for every database-sourced value so listing content cannot
  // be interpreted as HTML when it is displayed in a card.
  function createTextElement(tagName, className, text) {
    const element = document.createElement(tagName);
    element.className = className;
    element.textContent = text;
    return element;
  }

  // Map stored form values to clear card labels while preserving any other
  // readable condition text returned by the database.
  function formatCondition(value) {
    const labels = new Map([
      ["like-new", "Like new"],
      ["very-good", "Very good"],
      ["good", "Good"],
      ["fair", "Fair"],
      ["any", "Any condition"],
    ]);

    if (labels.has(value)) {
      return labels.get(value);
    }

    return typeof value === "string" && value.length > 0
      ? value.replace(/-/g, " ")
      : "Not specified";
  }

  // Confirm and delete only the selected row belonging to this authenticated
  // user. The card is removed only after Supabase confirms the delete worked.
  function attachDeleteHandler(button, card, listing, userId) {
    button.addEventListener("click", async () => {
      if (button.disabled) {
        return;
      }

      const listingTitle = listing.title || "this textbook listing";
      if (!window.confirm(`Delete "${listingTitle}"? This action cannot be undone.`)) {
        return;
      }

      button.disabled = true;
      showStatus("Deleting your listing...");

      try {
        const { error } = await window.supabaseClient
          .from("listings")
          .delete()
          .eq("id", listing.id)
          .eq("user_id", userId);
        if (error) {
          throw error;
        }

        card.remove();
        const hasListings = listingsGrid.children.length > 0;
        emptyState.hidden = hasListings;
        if (hasListings) {
          statusMessage.hidden = true;
        } else {
          showStatus("Listing deleted.");
        }
      } catch (error) {
        showStatus(`Unable to delete listing: ${error.message}`);
        button.disabled = false;
      }
    });
  }

  // Build each owned database row with the Browse page's card styles and a
  // dedicated Delete action. Only known listing types become CSS badge names.
  function createListingCard(listing, userId) {
    const type = typeof listing.listing_type === "string"
      ? listing.listing_type.toLowerCase()
      : "";
    const typeLabels = new Map([
      ["sell", "Sell"],
      ["buy", "Buy"],
      ["trade", "Trade"],
    ]);
    const typeLabel = typeLabels.get(type);
    const card = document.createElement("article");
    card.className = "book-card";

    const topLine = document.createElement("div");
    topLine.className = "card-topline";
    const badge = document.createElement("span");
    badge.className = `badge${typeLabel ? ` badge-${type}` : ""}`;
    badge.textContent = typeLabel || "Listing";
    topLine.appendChild(badge);

    if (listing.price !== null && listing.price !== undefined && listing.price !== "") {
      const price = Number(listing.price);
      if (Number.isFinite(price)) {
        topLine.appendChild(
          createTextElement(
            "span",
            "card-price",
            `₦${price.toLocaleString(undefined, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            })}`
          )
        );
      }
    }

    card.appendChild(topLine);
    card.appendChild(
      createTextElement("h3", "", listing.title || "Untitled textbook")
    );
    card.appendChild(
      createTextElement("p", "book-author", `By ${listing.author || "Unknown author"}`)
    );

    const condition = document.createElement("p");
    condition.className = "book-condition";
    condition.appendChild(createTextElement("span", "", "Condition"));
    condition.appendChild(document.createTextNode(formatCondition(listing.condition)));
    card.appendChild(condition);

    if (listing.description) {
      card.appendChild(
        createTextElement("p", "listing-description", listing.description)
      );
    }
    if (listing.contact_info) {
      card.appendChild(
        createTextElement("p", "listing-contact", `Contact: ${listing.contact_info}`)
      );
    }

    const deleteButton = document.createElement("button");
    deleteButton.className = "button button-delete";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute(
      "aria-label",
      `Delete listing: ${listing.title || "Untitled textbook"}`
    );
    attachDeleteHandler(deleteButton, card, listing, userId);
    card.appendChild(deleteButton);

    return card;
  }

  // Fetch rows using the current authenticated user's ID. This client-side
  // filter limits the page results; Supabase RLS must also enforce ownership.
  async function loadUserListings(userId) {
    showStatus("Loading your listings...");
    try {
      const { data, error } = await window.supabaseClient
        .from("listings")
        .select("*")
        .eq("user_id", userId);
      if (error) {
        throw error;
      }
      if (!Array.isArray(data)) {
        throw new Error("The listings response was not a list.");
      }
      if (data.some((listing) => !listing || typeof listing !== "object" || !listing.id)) {
        throw new Error("A listing is missing its required id.");
      }

      listingsGrid.replaceChildren(...data.map((listing) => createListingCard(listing, userId)));
      statusMessage.hidden = true;
      emptyState.hidden = data.length > 0;
    } catch (error) {
      listingsGrid.replaceChildren();
      emptyState.hidden = true;
      showStatus(`Unable to load your listings: ${error.message}`);
    }
  }

  // Require a valid Supabase session before making the page visible or querying
  // the table. Preserve this destination so login can return the user here.
  async function protectAndLoadPage() {
    try {
      if (!window.supabaseClient) {
        throw new Error("Supabase is unavailable. Check that the client scripts loaded.");
      }

      const { data, error } = await window.supabaseClient.auth.getSession();
      if (error) {
        throw error;
      }

      if (!data.session) {
        window.alert("You must be logged in to view your listings.");
        const loginUrl = new URL("login.html", window.location.href);
        loginUrl.searchParams.set("returnTo", "my-listings.html");
        window.location.replace(loginUrl.href);
        return;
      }
      if (!data.session.user || !data.session.user.id) {
        throw new Error("The active session does not include a user ID.");
      }

      document.body.hidden = false;
      await loadUserListings(data.session.user.id);
    } catch (error) {
      window.alert(`Unable to verify your sign-in: ${error.message}`);
      window.location.replace("login.html");
    }
  }

  void protectAndLoadPage();
})();

// Browse-page behavior is kept separate from the page markup so fetching,
// rendering, and filtering Supabase listings remain easy to review.
// Log the initialized shared client once at page startup to help diagnose
// script-loading or initialization problems before the listings query runs.
console.log("Supabase client:", window.supabaseClient);

(function initializeListingBrowser() {
  const conditionLabels = new Map([
    ["like-new", "Like new"],
    ["very-good", "Very good"],
    ["good", "Good"],
    ["fair", "Fair"],
    ["any", "Any condition"],
  ]);
  const typeLabels = new Map([
    ["sell", "Sell"],
    ["buy", "Buy"],
    ["trade", "Trade"],
  ]);
  const bookGrid = document.querySelector("#book-grid");
  const statusMessage = document.querySelector("#listings-status");
  const emptyState = document.querySelector("#empty-state");
  const searchInput = document.querySelector("#listing-search");
  const filterButtons = document.querySelectorAll(".filter-button");

  if (!bookGrid || !statusMessage || !emptyState) {
    return;
  }

  let listings = [];
  let selectedFilter = "all";
  let listingsLoaded = false;

  // Create text-only elements rather than interpolating database values into
  // HTML, so untrusted listing content cannot inject markup or script.
  function createTextElement(tagName, className, text) {
    const element = document.createElement(tagName);
    element.className = className;
    element.textContent = text;
    return element;
  }

  // Convert the database's stored condition value into a readable label.
  function formatCondition(value) {
    if (conditionLabels.has(value)) {
      return conditionLabels.get(value);
    }

    return typeof value === "string" && value.length > 0
      ? value.replace(/-/g, " ")
      : "Not specified";
  }

  // Build one listing card from a database row using safe DOM APIs. The badge
  // class is selected only from the known listing types used by the filters.
  function createListingCard(listing) {
    const type = typeof listing.listing_type === "string"
      ? listing.listing_type.toLowerCase()
      : "";
    const typeLabel = typeLabels.get(type);
    const card = document.createElement("article");
    card.className = "book-card";
    card.dataset.listingType = type;

    const topLine = document.createElement("div");
    topLine.className = "card-topline";
    const badge = document.createElement("span");
    badge.className = `badge${typeLabel ? ` badge-${type}` : ""}`;
    badge.textContent = typeLabel || "Listing";
    topLine.appendChild(badge);

    if (listing.price !== null && listing.price !== undefined && listing.price !== "") {
      const numericPrice = Number(listing.price);
      if (Number.isFinite(numericPrice)) {
        topLine.appendChild(
          createTextElement(
            "span",
            "card-price",
            // Listing prices are stored as numbers and displayed in Nigerian
            // naira to match the create-listing form.
            `₦${numericPrice.toLocaleString(undefined, {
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

    // Read contact details from the same contact_info column used on inserts.
    if (listing.contact_info) {
      card.appendChild(
        createTextElement("p", "listing-contact", `Contact: ${listing.contact_info}`)
      );
    }

    return card;
  }

  // Apply the active filter to the current database results and keep each
  // filter button's visual and accessible pressed state in sync.
  function renderListings() {
    // Match the query against only the title and author, ignoring letter case
    // and surrounding whitespace so partial searches feel natural.
    const searchTerm = searchInput ? searchInput.value.trim().toLocaleLowerCase() : "";
    const matchingListings = listings.filter((listing) => {
      const title = typeof listing.title === "string" ? listing.title : "";
      const author = typeof listing.author === "string" ? listing.author : "";
      return !searchTerm
        || title.toLocaleLowerCase().includes(searchTerm)
        || author.toLocaleLowerCase().includes(searchTerm);
    });

    // Build cards from the search matches, then apply the selected listing
    // type below so text search and the existing buttons work together.
    const cards = matchingListings.map(createListingCard);
    bookGrid.replaceChildren(...cards);

    let visibleCount = 0;
    bookGrid.querySelectorAll(".book-card").forEach((card) => {
      const isVisible =
        selectedFilter === "all" || card.dataset.listingType === selectedFilter;
      card.hidden = !isVisible;
      if (isVisible) {
        visibleCount += 1;
      }
    });

    emptyState.hidden = !listingsLoaded || visibleCount > 0;
  }

  // Re-render as the visitor types so search results update immediately.
  if (searchInput) {
    searchInput.addEventListener("input", renderListings);
  }

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      selectedFilter = button.dataset.filter;
      filterButtons.forEach((filterButton) => {
        const isSelected = filterButton === button;
        filterButton.classList.toggle("is-selected", isSelected);
        filterButton.setAttribute("aria-pressed", String(isSelected));
      });
      renderListings();
    });
  });

  // Fetch all public listing rows once when the browse page loads. Supabase
  // Row Level Security should define which rows the anon/authenticated client
  // is allowed to read; any API error is shown instead of silently ignored.
  async function loadListings() {
    statusMessage.textContent = "Loading listings...";
    statusMessage.hidden = false;
    emptyState.hidden = true;

    try {
      if (!window.supabaseClient) {
        throw new Error("Supabase is unavailable. Check that the client scripts loaded.");
      }

      const { data, error } = await window.supabaseClient
        .from("listings")
        .select("*");
      if (error) {
        throw error;
      }
      if (!Array.isArray(data)) {
        throw new Error("The listings response was not a list.");
      }
      if (data.some((listing) => !listing || typeof listing !== "object" || Array.isArray(listing))) {
        throw new Error("The listings response contains an invalid row.");
      }

      listings = data;
      listingsLoaded = true;
      renderListings();
      statusMessage.hidden = true;
    } catch (error) {
      // Keep database and network details in the developer console, while
      // showing visitors a concise recovery message in the page's live region.
      console.error("Unable to load listings from Supabase:", error);
      bookGrid.replaceChildren();
      statusMessage.textContent =
        "We couldn't load listings right now. Please refresh the page to try again.";
      statusMessage.hidden = false;
    }
  }

  void loadListings();
})();

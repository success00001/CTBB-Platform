// Listing creation is isolated in an immediately invoked function so its
// helpers do not collide with the shared authentication or browse scripts.
(function initializeListingForm() {
  const form = document.querySelector("#listing-form");

  if (!form) {
    return;
  }

  const statusMessage = document.querySelector("#listing-message");
  const submitButton = form.querySelector('button[type="submit"]');
  const priceInput = form.elements.price;
  const priceRequirement = document.querySelector("#price-requirement");
  const listingTypeInputs = form.querySelectorAll('input[name="listing-type"]');

  // Keep the price requirement synchronized with the selected transaction
  // type: selling requires a price, while Buy and Trade listings may omit it.
  function updatePriceRequirement() {
    const selectedListingType = form.querySelector(
      'input[name="listing-type"]:checked'
    );
    const isSellListing =
      selectedListingType !== null && selectedListingType.value === "sell";

    priceInput.required = isSellListing;
    priceRequirement.textContent = isSellListing
      ? "(required for Sell)"
      : "(optional for Buy or Trade; required for Sell)";
  }

  listingTypeInputs.forEach((input) => {
    input.addEventListener("change", updatePriceRequirement);
  });
  updatePriceRequirement();

  // Keep submission feedback in the page so both validation and Supabase
  // errors are visible without losing the values the student entered.
  function showMessage(message) {
    statusMessage.textContent = message;
    statusMessage.hidden = false;
  }

  // Supabase's session is checked again at submit time, since a session may
  // expire after the initial page-load route guard has run.
  function redirectToLogin() {
    window.alert("You must be logged in to sell a textbook.");
    const loginUrl = new URL("login.html", window.location.href);
    loginUrl.searchParams.set("returnTo", "create-listing.html");
    window.location.replace(loginUrl.href);
  }

  // Validate the form, verify the active account, and insert a listing row
  // whose user_id is taken from the authenticated Supabase session.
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
    showMessage("Publishing your listing...");

    try {
      if (!window.supabaseClient) {
        throw new Error("Supabase is unavailable. Check that the client scripts loaded.");
      }

      const { data: sessionData, error: sessionError } =
        await window.supabaseClient.auth.getSession();
      if (sessionError) {
        throw sessionError;
      }

      if (!sessionData.session) {
        redirectToLogin();
        return;
      }

      const priceValue = form.elements.price.value;
      const listing = {
        title: form.elements.title.value.trim(),
        author: form.elements.author.value.trim(),
        condition: form.elements.condition.value,
        listing_type: form.elements["listing-type"].value,
        price: priceValue === "" ? null : Number(priceValue),
        // The form input is named "email", while the Supabase table column is
        // named "contact_info"; map the submitted contact value accordingly.
        contact_info: form.elements.email.value.trim(),
        description: form.elements.description.value.trim(),
        user_id: sessionData.session.user.id,
      };

      const { error: insertError } = await window.supabaseClient
        .from("listings")
        .insert(listing);
      if (insertError) {
        throw insertError;
      }

      window.location.assign("index.html");
    } catch (error) {
      showMessage(`Unable to publish listing: ${error.message}`);
      submitButton.disabled = false;
    }
  });
})();

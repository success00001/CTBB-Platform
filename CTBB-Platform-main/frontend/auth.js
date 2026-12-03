// Preserve the existing create-listing return flow without accepting arbitrary
// destinations from a URL parameter.
const LISTING_RETURN_PATH = "create-listing.html";
const MY_LISTINGS_RETURN_PATH = "my-listings.html";
const FEEDBACK_RETURN_PATH = "feedback.html";

function getSafeReturnPath() {
  const requestedPath = new URLSearchParams(window.location.search).get("returnTo");
  if (requestedPath === LISTING_RETURN_PATH) {
    return LISTING_RETURN_PATH;
  }
  if (requestedPath === MY_LISTINGS_RETURN_PATH) {
    return MY_LISTINGS_RETURN_PATH;
  }
  return requestedPath === FEEDBACK_RETURN_PATH
    ? FEEDBACK_RETURN_PATH
    : "index.html";
}

// Keep the return destination when users switch between the login and
// registration pages.
const authSwitchLink = document.querySelector(".auth-switch a");
if (authSwitchLink && getSafeReturnPath() !== "index.html") {
  const switchUrl = new URL(authSwitchLink.href, window.location.href);
  switchUrl.searchParams.set("returnTo", getSafeReturnPath());
  authSwitchLink.href = switchUrl.href;
}

function validateForm(form) {
  if (form.checkValidity()) {
    return true;
  }

  form.reportValidity();
  return false;
}

function getSupabaseClient() {
  if (!window.supabaseClient) {
    throw new Error("Supabase client is unavailable. Confirm the CDN and supabase.js loaded successfully.");
  }

  return window.supabaseClient;
}

// Attach an independent visibility control to every password input marked in
// the login and registration pages. aria-controls connects each button to its
// input, while aria-pressed and aria-label announce the current visibility.
document.querySelectorAll("[data-password-toggle]").forEach((toggleButton) => {
  const passwordInputId = toggleButton.getAttribute("aria-controls");
  const passwordInput = document.getElementById(passwordInputId);

  if (!passwordInput) {
    console.error(`Password toggle target was not found: ${passwordInputId}`);
    return;
  }

  const associatedLabel = document.querySelector(`label[for="${passwordInputId}"]`);
  const passwordFieldName = associatedLabel
    ? associatedLabel.textContent.replace("*", "").trim()
    : "password";

  toggleButton.addEventListener("click", () => {
    const shouldRevealPassword = passwordInput.type === "password";
    passwordInput.type = shouldRevealPassword ? "text" : "password";
    toggleButton.setAttribute("aria-pressed", String(shouldRevealPassword));
    toggleButton.setAttribute(
      "aria-label",
      `${shouldRevealPassword ? "Hide" : "Show"} ${passwordFieldName}`
    );
  });
});

// Check the listing route as soon as its form is found. The page starts hidden
// in create-listing.html so its content cannot flash while Supabase checks the
// session; it is revealed only after an active session has been confirmed.
const listingForm = document.querySelector("#listing-form");

async function protectListingRoute() {
  try {
    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error) {
      throw error;
    }

    if (!data.session) {
      window.alert("You must be logged in to sell a textbook.");
      const loginUrl = new URL("login.html", window.location.href);
      loginUrl.searchParams.set("returnTo", LISTING_RETURN_PATH);
      window.location.replace(loginUrl.href);
      return;
    }

    // Reveal the route only after the session check succeeds, allowing an
    // authenticated student to use the page normally.
    document.body.hidden = false;
  } catch (error) {
    window.alert(`Unable to verify your sign-in: ${error.message}`);
    window.location.replace("login.html");
  }
}

if (listingForm) {
  // Start route protection immediately; the listing page remains hidden until
  // the asynchronous Supabase session lookup approves access.
  void protectListingRoute();
}

// Sign in with the email and password entered in the login form. Supabase
// persists the resulting session, so no client-side mock auth flag is needed.
const loginForm = document.querySelector("#login-form");
if (loginForm) {
  const loginMessage = document.querySelector("#login-message");
  const message = new URLSearchParams(window.location.search).get("message");

  if (message && loginMessage) {
    loginMessage.textContent = message;
    loginMessage.hidden = false;
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!validateForm(loginForm)) {
      return;
    }

    try {
      const { error } = await getSupabaseClient().auth.signInWithPassword({
        email: loginForm.elements.email.value,
        password: loginForm.elements.password.value,
      });

      if (error) {
        throw error;
      }

      window.location.assign(getSafeReturnPath());
    } catch (error) {
      if (loginMessage) {
        loginMessage.textContent = error.message;
        loginMessage.hidden = false;
      } else {
        window.alert(`Unable to log in: ${error.message}`);
      }
    }
  });
}

// Create the account with Supabase after checking that both password fields
// match, and retain the entered full name as user metadata.
const registerForm = document.querySelector("#register-form");
if (registerForm) {
  const passwordInput = registerForm.elements.password;
  const confirmPasswordInput = registerForm.elements["confirm-password"];

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    confirmPasswordInput.setCustomValidity(
      passwordInput.value === confirmPasswordInput.value ? "" : "Passwords must match."
    );

    if (!validateForm(registerForm)) {
      return;
    }

    try {
      const { data, error } = await getSupabaseClient().auth.signUp({
        email: registerForm.elements.email.value,
        password: passwordInput.value,
        options: {
          data: {
            full_name: registerForm.elements.name.value.trim(),
          },
        },
      });

      if (error) {
        throw error;
      }

      // Supabase's auth client saves the session returned by signUp automatically.
      // Requiring that session here prevents redirecting a newly created but
      // unauthenticated account to the home page as though login had succeeded.
      // If no session is returned, email confirmation is likely enabled in the
      // Supabase project; immediate login requires that setting to be disabled.
      if (!data.session) {
        throw new Error(
          "Supabase created the account but did not return an active session. Disable email confirmation to allow immediate login."
        );
      }

      // Navigate only after Supabase has established and persisted the session.
      // Use the same allowlisted destination as login so protected routes work
      // when a new student registers instead of signing in.
      window.location.href = getSafeReturnPath();
    } catch (error) {
      window.alert(`Unable to complete registration and sign-in: ${error.message}`);
    }
  });

  confirmPasswordInput.addEventListener("input", () => {
    confirmPasswordInput.setCustomValidity("");
  });
}

// Expose one reusable logout action and connect it to any logout controls in
// the navigation.
async function logout() {
  try {
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) {
      throw error;
    }

    window.location.assign("login.html");
  } catch (error) {
    window.alert(`Unable to log out: ${error.message}`);
  }
}

window.logout = logout;

// Keep the mobile account control useful for both signed-out and signed-in
// visitors. The menu starts closed in the HTML, and this one state helper keeps
// its visual visibility and the button's accessibility state synchronized.
const accountToggles = document.querySelectorAll("[data-account-toggle]");
const menuIconToggle = document.querySelector("[data-menu-icon-toggle]");
const accountMenu = document.querySelector("[data-account-menu]");
const accountName = document.querySelector("[data-account-name]");

function setAccountMenuOpen(isOpen) {
  if (accountToggles.length === 0 || !accountMenu) {
    return;
  }

  accountMenu.hidden = !isOpen;
  accountToggles.forEach((toggle) => {
    toggle.setAttribute("aria-expanded", String(isOpen));
  });
  if (menuIconToggle) {
    menuIconToggle.setAttribute(
      "aria-label",
      isOpen ? "Close account menu" : "Open account menu"
    );
  }
}

if (accountToggles.length > 0 && accountMenu) {
  // Both the account name and the separate icon button intentionally control
  // the same dropdown, so either touch target opens and closes it.
  accountToggles.forEach((toggle) => {
    toggle.addEventListener("click", () => {
      setAccountMenuOpen(accountMenu.hidden);
    });
  });

  // Close the dropdown after an outside click without interfering with clicks
  // on either toggle or on account actions inside the dropdown itself.
  document.addEventListener("click", (event) => {
    const clickedToggle = Array.from(accountToggles)
      .some((toggle) => toggle.contains(event.target));
    if (!accountMenu.contains(event.target) && !clickedToggle) {
      setAccountMenuOpen(false);
    }
  });

  // Escape provides a keyboard alternative to clicking outside the popup and
  // returns focus to the control that opened it.
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !accountMenu.hidden) {
      setAccountMenuOpen(false);
      accountToggles[0].focus();
    }
  });

  const logoutButton = accountMenu.querySelector("[data-logout]");
  if (logoutButton) {
    logoutButton.addEventListener("click", () => {
      setAccountMenuOpen(false);
      void logout();
    });
  }

  const loginLink = accountMenu.querySelector("[data-account-login]");
  const registerLink = accountMenu.querySelector("[data-account-register]");
  const myListingsLink = accountMenu.querySelector("[data-account-my-listings]");
  const adminLink = accountMenu.querySelector("[data-admin-link]");

  // Supabase supplies the current session and metadata. The admin email check
  // only decides whether to display a convenient dashboard link; admin.js and
  // Supabase Row Level Security must still enforce authorization.
  if (window.supabaseClient) {
    window.supabaseClient.auth.getSession()
      .then(({ data, error }) => {
        if (error) {
          console.error("Unable to read the Supabase session:", error.message);
          return;
        }

        const user = data.session ? data.session.user : null;
        if (!user) {
          if (accountName) {
            accountName.textContent = "";
            accountName.hidden = true;
          }
          if (loginLink) {
            loginLink.hidden = false;
          }
          if (registerLink) {
            registerLink.hidden = false;
          }
          if (myListingsLink) {
            myListingsLink.hidden = true;
          }
          if (adminLink) {
            adminLink.hidden = true;
          }
          if (logoutButton) {
            logoutButton.hidden = true;
          }
          return;
        }

        const metadataName = user.user_metadata
          && typeof user.user_metadata.full_name === "string"
          ? user.user_metadata.full_name.trim()
          : "";
        const emailName = typeof user.email === "string"
          ? user.email.split("@")[0]
          : "";

        if (accountName) {
          accountName.textContent = metadataName || emailName || "My Account";
          accountName.hidden = false;
        }
        if (loginLink) {
          loginLink.hidden = true;
        }
        if (registerLink) {
          registerLink.hidden = true;
        }
        if (myListingsLink) {
          myListingsLink.hidden = false;
        }
        if (adminLink) {
          adminLink.hidden = (user.email || "").toLowerCase() !== "admin@gmail.com";
        }
        if (logoutButton) {
          logoutButton.hidden = false;
        }
      })
      .catch((error) => {
        console.error("Unable to read the Supabase session:", error);
      });
  } else {
    console.error("Supabase client is unavailable; account navigation could not be initialized.");
  }
}

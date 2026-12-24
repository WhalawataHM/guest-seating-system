// Replace this with the deployed Google Apps Script web app URL.
const API_ENDPOINT = "https://script.google.com/macros/s/AKfycbxBqCyzy-NJgtszY6b2nWe50kP7CXLZGxinRxzpl_CDbgGUlqGFOOxutN0IjzsgiiwQ/exec";
const STAFF_PIN = "2648444422228888";
const searchForm = document.querySelector("#search-form");
const sheetSelect = document.querySelector("#sheet-name");
const telephoneInput = document.querySelector("#telephone");
const searchButton = document.querySelector("#search-button");
const resultContent = document.querySelector("#result-content");
const resultsHeading = document.querySelector("#results-heading");
const resultsBadge = document.querySelector("#results-badge");
const currentYear = document.querySelector("#current-year");

currentYear.textContent = new Date().getFullYear();

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const sheetName = sheetSelect.value;
  const telephone = telephoneInput.value.trim();

  if (!sheetName) {
    sheetSelect.focus();
    showNotice("Select a guest list", "Choose 25th, 26th, or 27th before searching.");
    return;
  }

  if (!telephone) {
    telephoneInput.focus();
    showNotice("Enter a phone number", "Please enter the guest's registered telephone number.");
    return;
  }

  if (!isConfiguredEndpoint(API_ENDPOINT)) {
    showNotice(
      "Search isn't connected yet",
      "Add your deployed Google Apps Script web app URL in script.js to enable guest lookups.",
      "error",
    );
    return;
  }

  await findGuest(telephone, sheetName, STAFF_PIN);
});

function isConfiguredEndpoint(endpoint) {
  return endpoint.startsWith("https://") && !endpoint.includes("YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL");
}

async function findGuest(telephone, sheetName, pin) {
  setLoading(true);
  resultsHeading.textContent = `Searching the ${sheetName} guest list`;
  resultsBadge.textContent = "SEARCHING";
  resultContent.replaceChildren(createLoadingState());

  try {
    const url = new URL(API_ENDPOINT);
    const response = await fetch(url.toString(), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: new URLSearchParams({ telephone, sheet: sheetName, pin }).toString(),
    });

    if (!response.ok) {
      throw new Error(`The lookup service returned status ${response.status}.`);
    }

    const data = await response.json();
    if (data && data.error) {
      showNotice("Lookup unavailable", data.error, "error");
      return;
    }

    const guests = Array.isArray(data) ? data : data && data.guests;
    if (!Array.isArray(guests)) {
      throw new Error("The lookup service returned an unexpected response.");
    }

    const matches = guests.filter((guest) => guest && getGuestName(guest));
    if (matches.length === 0) {
      showNotice(
        "Guest Not Found",
        "We couldn't find a guest with that telephone number. Check the number and try again.",
        "empty",
      );
      return;
    }

    showGuest(matches);
  } catch (error) {
    showNotice(
      "Unable to search right now",
      error instanceof Error
        ? `${error.message} Check your connection or contact your event administrator.`
        : "Check your connection or contact your event administrator.",
      "error",
    );
  } finally {
    setLoading(false);
  }
}

function getGuestName(guest) {
  return guest.name || guest.guestName || guest["Guest Name"];
}

function showGuest(guests) {
  const firstGuest = guests[0];
  const name = getGuestName(firstGuest);
  const telephone =
    firstGuest.telephone || firstGuest.phone || firstGuest["Telephone"] || telephoneInput.value.trim();
  const seatingNumbers = [
    ...new Set(
      guests.flatMap((guest) =>
        normalizeSeatingNumbers(
          guest.seatingNumbers ??
            guest.seatingNo ??
            guest.seating ??
            guest["Seating No"] ??
            [],
        ),
      ),
    ),
  ];
  const paxCounts = [
    ...new Set(
      guests.flatMap((guest) =>
        normalizeRemarks(
          guest.paxCount ?? guest.remarks ?? guest.remark ?? guest["Remarks"] ?? [],
        ),
      ),
    ),
  ];

  resultsHeading.textContent = "Guest found";
  resultsBadge.textContent = "GUEST FOUND";

  const card = document.createElement("article");
  card.className = "result-card";

  const summary = document.createElement("div");
  summary.className = "guest-summary";
  summary.append(
    createDetail("Guest name", name),
    createDetail("Telephone", telephone),
    createDetail("Pax Count", paxCounts.length > 0 ? paxCounts.join(", ") : "No pax count"),
  );

  const seatingHeader = document.createElement("div");
  seatingHeader.className = "seating-header";
  const seatingTitle = document.createElement("h3");
  seatingTitle.textContent = "Seating numbers";
  seatingHeader.append(seatingTitle);

  const seatCount = document.createElement("span");
  seatCount.className = "seat-count";
  seatCount.textContent = `${seatingNumbers.length} ${seatingNumbers.length === 1 ? "seat" : "seats"}`;
  seatingHeader.append(seatCount);

  const seatGrid = document.createElement("div");
  seatGrid.className = "seat-grid";

  if (seatingNumbers.length === 0) {
    const noSeats = document.createElement("p");
    noSeats.className = "empty-state-copy";
    noSeats.textContent = "No seating numbers are listed for this guest.";
    seatGrid.append(noSeats);
  } else {
    seatingNumbers.forEach((seat, index) => {
      const seatCard = document.createElement("div");
      seatCard.className = "seat-card";

      const label = document.createElement("span");
      label.className = "seat-card-label";
      label.textContent = `Seat ${index + 1}`;

      const number = document.createElement("span");
      number.className = "seat-card-number";
      number.textContent = seat;

      seatCard.append(label, number);
      seatGrid.append(seatCard);
    });
  }

  card.append(summary, seatingHeader, seatGrid);
  resultContent.replaceChildren(card);
}

function normalizeSeatingNumbers(value) {
  const seats = Array.isArray(value) ? value : [value];
  return seats
    .flatMap((seat) => (typeof seat === "string" ? seat.split(",") : [seat]))
    .map((seat) => String(seat ?? "").trim())
    .filter(Boolean);
}

function normalizeRemarks(value) {
  const remarks = Array.isArray(value) ? value : [value];
  return remarks
    .map((remark) => String(remark ?? "").trim())
    .filter(Boolean);
}

function createDetail(label, value) {
  const wrapper = document.createElement("div");
  const detailLabel = document.createElement("p");
  detailLabel.className = "detail-label";
  detailLabel.textContent = label;
  const detailValue = document.createElement("p");
  detailValue.className = "detail-value";
  detailValue.textContent = value;
  wrapper.append(detailLabel, detailValue);
  return wrapper;
}

function showNotice(title, message, variant = "empty") {
  resultsHeading.textContent = title;
  resultsBadge.textContent = variant === "error" ? "ERROR" : variant === "empty" ? "NO MATCH" : "LOOKUP";

  const notice = document.createElement("div");
  notice.className = `notice-state${variant === "error" ? " error" : ""}`;

  const icon = document.createElement("span");
  icon.className = "empty-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = variant === "error"
    ? '<svg viewBox="0 0 32 32" fill="none"><path d="M16 5.5 28 26.25H4L16 5.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 12v6M16 22h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 32 32" fill="none"><circle cx="14" cy="13" r="7.25" stroke="currentColor" stroke-width="1.5"/><path d="m19.5 18.5 6 6M11.5 13h5" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"/></svg>';

  const heading = document.createElement("h3");
  heading.textContent = title;
  const description = document.createElement("p");
  description.textContent = message;
  notice.append(icon, heading, description);
  resultContent.replaceChildren(notice);
}

function createLoadingState() {
  const loading = document.createElement("div");
  loading.className = "loading-state";
  loading.setAttribute("role", "status");

  const spinner = document.createElement("span");
  spinner.className = "spinner";
  spinner.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.textContent = "Looking up guest details...";
  loading.append(spinner, label);
  return loading;
}

function setLoading(isLoading) {
  searchButton.disabled = isLoading;
  searchButton.querySelector(".button-label").textContent = isLoading ? "Searching" : "Find guest";
}

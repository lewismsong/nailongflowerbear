requireAuthenticatedUser();

const tripRef = initializeFirebaseDatabase().ref("toronto");
const tripDates = document.getElementById("trip-dates");
const addDay = document.getElementById("add-day");
const countRef = tripRef.child("_dayCount");

function showTripError(message) {
  document.getElementById("france-error").textContent = message;
}

const appendDay = initializeTripItinerary(tripRef, [window.canadaTrip.day(0)], showTripError);
initializeTripDates(tripRef, showTripError, tripDates.textContent);
initializeTripReservations(tripRef, showTripError);

// adding a planning day never sets a departure date or replaces an open note.
let dayCount = 1;
countRef.on("value", snapshot => {
  const count = snapshot.val() ?? 1;
  if (!Number.isInteger(count) || count < 1 || count > 366) {
    showTripError("couldn't load the itinerary length.");
    return;
  }
  while (dayCount < count) appendDay(window.canadaTrip.day(dayCount++));
  addDay.disabled = dayCount >= 366;
}, () => showTripError("couldn't load planning days. check your connection."));
addDay.addEventListener("click", async () => {
  const next = dayCount + 1;
  addDay.disabled = true;
  try {
    await countRef.transaction(count => Math.max(count || 1, next), undefined, false);
    showTripError("");
  } catch {
    showTripError("couldn't add a day. check your connection and try again.");
  } finally {
    addDay.disabled = dayCount >= 366;
  }
});

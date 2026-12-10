document.addEventListener("DOMContentLoaded", function () {

    const guestScreen = document.getElementById("guestScreen");
    const guestButton = document.getElementById("guestButton");

    console.log("Guest script loaded");
    console.log("Guest screen:", guestScreen);
    console.log("Guest value:", localStorage.getItem("movieFinderGuest"));

    if (!guestScreen || !guestButton) return;

    guestScreen.hidden = false;

    guestButton.addEventListener("click", function () {
        localStorage.setItem("movieFinderGuest", "true");
        guestScreen.hidden = true;
    });

});
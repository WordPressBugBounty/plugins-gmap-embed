/**
 * Google Geocoder & Places Autocomplete Adapter
 * @since 2.0.0
 */
(function (window) {
  "use strict";

  var GoogleGeocoder = {
    /**
     * Attach places autocomplete to an input field
     * @param {HTMLInputElement} input
     * @param {Object} options
     * @param {Function} onPlaceSelected
     */
    initAutocomplete: function (input, options, onPlaceSelected) {
      if (typeof google === "undefined" || !google.maps || !google.maps.places) {
        console.warn("WGM: Google Places API is not available.");
        return null;
      }

      var autocomplete = new google.maps.places.Autocomplete(input, options || {});
      autocomplete.addListener("place_changed", function () {
        var place = autocomplete.getPlace();
        if (place && place.geometry && place.geometry.location) {
          var pLat = place.geometry.location.lat();
          var pLng = place.geometry.location.lng();
          if (typeof jQuery !== "undefined") {
            jQuery(input).attr("data-lat", pLat).attr("data-lng", pLng);
          } else if (input.setAttribute) {
            input.setAttribute("data-lat", pLat);
            input.setAttribute("data-lng", pLng);
          }
          if (typeof onPlaceSelected === "function") {
            onPlaceSelected({
              lat: pLat,
              lng: pLng,
              name: place.name || "",
              address: place.formatted_address || "",
              place: place,
            });
          }
        }
      });
      return autocomplete;
    },

    /**
     * Geocode an address string
     * @param {string} address
     * @param {Function} callback
     */
    geocode: function (address, callback) {
      if (typeof google === "undefined" || !google.maps || !google.maps.Geocoder) {
        if (typeof callback === "function") callback(null, "NO_API");
        return;
      }
      var geocoder = new google.maps.Geocoder();
      geocoder.geocode({ address: address }, function (results, status) {
        if (status === "OK" && results && results[0]) {
          var loc = results[0].geometry.location;
          callback({
            lat: loc.lat(),
            lng: loc.lng(),
            formatted_address: results[0].formatted_address,
            raw: results[0],
          }, "OK");
        } else {
          callback(null, status);
        }
      });
    },

    /**
     * Reverse geocode a lat/lng to an address
     * @param {number} lat
     * @param {number} lng
     * @param {Function} callback
     */
    reverseGeocode: function (lat, lng, callback) {
      if (typeof google === "undefined" || !google.maps || !google.maps.Geocoder) {
        if (typeof callback === "function") callback(null, "NO_API");
        return;
      }
      var geocoder = new google.maps.Geocoder();
      geocoder.geocode({ location: { lat: lat, lng: lng } }, function (results, status) {
        if (status === "OK" && results && results[0]) {
          callback(results[0].formatted_address, results[0]);
        } else {
          callback("", null);
        }
      });
    }
  };

  if (window.wgm_engine_factory) {
    window.wgm_engine_factory.registerGeocoder("google", GoogleGeocoder);
  }

  window.GoogleGeocoder = GoogleGeocoder;
})(window);


/**
 * Canonical Map Engine Adapter Interface
 * @since 2.0.0
 */
(function (window) {
  "use strict";

  function WGMMapAdapter() {
    this.map = null;
    this.markers = {};
    this.infowindows = {};
    this.circle = null;
  }

  WGMMapAdapter.prototype.init = function (container, options) {
    throw new Error("WGMMapAdapter: init() must be implemented by adapter.");
  };

  WGMMapAdapter.prototype.getNativeMap = function () {
    return this.map;
  };

  WGMMapAdapter.prototype.setCenter = function (lat, lng) {};
  WGMMapAdapter.prototype.setZoom = function (zoom) {};
  WGMMapAdapter.prototype.setView = function (lat, lng, zoom) {};
  WGMMapAdapter.prototype.setOptions = function (options) {};
  WGMMapAdapter.prototype.addMarker = function (markerData, onClick) {};
  WGMMapAdapter.prototype.removeMarker = function (markerId) {};
  WGMMapAdapter.prototype.clearMarkers = function () {};
  WGMMapAdapter.prototype.openInfoWindow = function (markerId, content) {};
  WGMMapAdapter.prototype.closeInfoWindow = function (markerId) {};
  WGMMapAdapter.prototype.closeAllInfoWindows = function () {};
  WGMMapAdapter.prototype.drawCircle = function (lat, lng, radiusKm, styles) {};
  WGMMapAdapter.prototype.removeCircle = function () {};
  WGMMapAdapter.prototype.fitBounds = function (markers) {};

  window.WGMMapAdapter = WGMMapAdapter;
})(window);


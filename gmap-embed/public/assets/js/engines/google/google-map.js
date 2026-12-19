/**
 * Google Maps Engine Adapter
 * Implements WGMMapAdapter for Google Maps JavaScript API
 * @since 2.0.0
 */
(function (window, $) {
  "use strict";

  if (typeof window.WGMMapAdapter !== "function") {
    console.error("WGM: WGMMapAdapter is not defined before loading GoogleMapAdapter.");
    return;
  }

  function GoogleMapAdapter() {
    window.WGMMapAdapter.call(this);
    this.infowindows = {};
  }

  GoogleMapAdapter.prototype = Object.create(window.WGMMapAdapter.prototype);
  GoogleMapAdapter.prototype.constructor = GoogleMapAdapter;

  /**
   * Initialize the Google Map canvas
   * @param {HTMLElement} mapDiv
   * @param {Object} data
   */
  GoogleMapAdapter.prototype.init = function (mapDiv, data) {
    if (typeof google === "undefined" || !google.maps || !google.maps.Map) {
      console.error("WGM: Google Maps API SDK is not available.");
      return;
    }

    var mapOptions = {
      center: new google.maps.LatLng(data.map_center.lat, data.map_center.lng),
      zoom: parseInt(data.map_zoom, 10),
      mapTypeId: google.maps.MapTypeId[data.map_type] || google.maps.MapTypeId.ROADMAP,
      scrollwheel: data.options.disable_mouse_wheel_zoom !== "Y",
      zoomControl: !!data.options.zoom_control,
      mapTypeControl: !!data.options.map_type_control,
      streetViewControl: !!data.options.street_view_control,
      fullscreenControl: !!data.options.fullscreen_control,
      rotateControl: !!data.options.rotate_control,
      scaleControl: !!data.options.scale_control,
      draggable: data.options.disable_mouse_dragging !== "Y",
      disableDoubleClickZoom: data.options.disable_mouse_double_click_zooming === "Y",
    };

    if (data.options.zoom_control_pos && google.maps.ControlPosition[data.options.zoom_control_pos]) {
      mapOptions.zoomControlOptions = {
        position: google.maps.ControlPosition[data.options.zoom_control_pos],
      };
    }
    if (data.options.map_type_control_pos && google.maps.ControlPosition[data.options.map_type_control_pos]) {
      mapOptions.mapTypeControlOptions = {
        position: google.maps.ControlPosition[data.options.map_type_control_pos],
      };
    }
    if (data.options.street_view_control_pos && google.maps.ControlPosition[data.options.street_view_control_pos]) {
      mapOptions.streetViewControlOptions = {
        position: google.maps.ControlPosition[data.options.street_view_control_pos],
      };
    }
    if (data.options.fullscreen_control_pos && google.maps.ControlPosition[data.options.fullscreen_control_pos]) {
      mapOptions.fullscreenControlOptions = {
        position: google.maps.ControlPosition[data.options.fullscreen_control_pos],
      };
    }
    if (data.options.rotate_control_pos && google.maps.ControlPosition[data.options.rotate_control_pos]) {
      mapOptions.rotateControlOptions = {
        position: google.maps.ControlPosition[data.options.rotate_control_pos],
      };
    }
    if (data.options.scale_control_pos && google.maps.ControlPosition[data.options.scale_control_pos]) {
      mapOptions.scaleControlOptions = {
        position: google.maps.ControlPosition[data.options.scale_control_pos],
      };
    }

    this.map = new google.maps.Map(mapDiv, mapOptions);

    if (data.theme_json) {
      try {
        this.map.setOptions({ styles: JSON.parse(data.theme_json) });
      } catch (e) {
        console.error("WGM: Invalid map theme JSON:", e);
      }
    }

    return this.map;
  };

  GoogleMapAdapter.prototype.setView = function (lat, lng, zoom) {
    if (this.map && typeof google !== "undefined" && google.maps) {
      this.map.setCenter(new google.maps.LatLng(lat, lng));
      if (zoom !== undefined && zoom !== null) {
        this.map.setZoom(parseInt(zoom, 10));
      }
    }
  };

  GoogleMapAdapter.prototype.setCenter = function (lat, lng, zoom) {
    if (this.map && typeof google !== "undefined" && google.maps) {
      this.map.setCenter(new google.maps.LatLng(lat, lng));
      if (zoom !== undefined && zoom !== null) {
        this.map.setZoom(parseInt(zoom, 10));
      }
    }
  };

  GoogleMapAdapter.prototype.setZoom = function (zoom) {
    if (this.map) {
      this.map.setZoom(parseInt(zoom, 10));
    }
  };

  GoogleMapAdapter.prototype.setOptions = function (options) {
    if (this.map) {
      this.map.setOptions(options);
    }
  };

  GoogleMapAdapter.prototype.addMarker = function (markerData, onClick) {
    if (!this.map || typeof google === "undefined" || !google.maps) return null;

    var coords = markerData.lat_lng ? markerData.lat_lng.split(",") : [markerData.lat, markerData.lng];
    var latLng = new google.maps.LatLng(parseFloat(coords[0]), parseFloat(coords[1]));

    var markerOptions = {
      position: latLng,
      map: this.map,
      title: markerData.marker_name || "",
      animation: (markerData.animation === "DROP" && google.maps.Animation) ? google.maps.Animation.DROP : undefined,
    };

    if (markerData.icon && markerData.icon.length > 0) {
      markerOptions.icon = markerData.icon;
    }

    var marker = new google.maps.Marker(markerOptions);
    marker.wgm_data = markerData;

    var markerKey = markerData.id || markerData.marker_idx;
    this.markers[markerKey] = marker;

    if (typeof onClick === "function") {
      marker.addListener("click", function (e) {
        onClick(marker, e);
      });
    }

    return marker;
  };

  GoogleMapAdapter.prototype.removeMarker = function (markerKey) {
    if (this.markers[markerKey]) {
      this.markers[markerKey].setMap(null);
      delete this.markers[markerKey];
    }
    if (this.infowindows[markerKey]) {
      this.infowindows[markerKey].close();
      delete this.infowindows[markerKey];
    }
  };

  GoogleMapAdapter.prototype.clearMarkers = function () {
    var self = this;
    Object.keys(this.markers).forEach(function (key) {
      if (self.markers[key] && typeof self.markers[key].setMap === "function") {
        self.markers[key].setMap(null);
      }
    });
    this.markers = {};
    this.closeAllInfoWindows();
  };

  GoogleMapAdapter.prototype.openInfoWindow = function (markerKey, content, anchorMarker) {
    var targetMarker = anchorMarker || this.markers[markerKey];
    if (!targetMarker || !this.map) return null;

    this.closeAllInfoWindows();

    var iw = new google.maps.InfoWindow({ content: content });
    iw.open({
      map: this.map,
      anchor: targetMarker,
      shouldFocus: false,
    });

    this.infowindows[markerKey] = iw;
    return iw;
  };

  GoogleMapAdapter.prototype.closeInfoWindow = function (markerKey) {
    if (this.infowindows[markerKey]) {
      this.infowindows[markerKey].close();
      delete this.infowindows[markerKey];
    }
  };

  GoogleMapAdapter.prototype.closeAllInfoWindows = function () {
    var self = this;
    Object.keys(this.infowindows).forEach(function (key) {
      if (self.infowindows[key] && typeof self.infowindows[key].close === "function") {
        self.infowindows[key].close();
      }
    });
    this.infowindows = {};
  };

  GoogleMapAdapter.prototype.drawCircle = function (lat, lng, radiusKm, styles) {
    if (!this.map || typeof google === "undefined" || !google.maps) return null;

    styles = styles || {};
    var radiusMeters = parseFloat(radiusKm) * 1000;
    var centerLatLng = new google.maps.LatLng(lat, lng);

    if (this.circle) {
      this.circle.setCenter(centerLatLng);
      this.circle.setRadius(radiusMeters);
      this.circle.setMap(this.map);
    } else {
      this.circle = new google.maps.Circle({
        map: this.map,
        center: centerLatLng,
        radius: radiusMeters,
        strokeColor: styles.stroke_color || "#4285F4",
        strokeOpacity: parseFloat(styles.stroke_opacity) || 0.8,
        strokeWeight: parseInt(styles.stroke_weight, 10) || 2,
        fillColor: styles.fill_color || "#4285F4",
        fillOpacity: parseFloat(styles.fill_opacity) || 0.2,
      });
    }

    return this.circle;
  };

  GoogleMapAdapter.prototype.removeCircle = function () {
    if (this.circle) {
      this.circle.setMap(null);
      this.circle = null;
    }
  };

  GoogleMapAdapter.prototype.fitBounds = function (markersArray) {
    if (!this.map || !markersArray || markersArray.length === 0 || typeof google === "undefined" || !google.maps) return;

    var bounds = new google.maps.LatLngBounds();
    markersArray.forEach(function (m) {
      if (m && typeof m.getPosition === "function" && m.getPosition()) {
        bounds.extend(m.getPosition());
      }
    });

    if (!bounds.isEmpty()) {
      this.map.fitBounds(bounds);
    }
  };

  // Register Google Maps adapter with factory
  if (window.wgm_engine_factory) {
    window.wgm_engine_factory.registerEngine("google_maps", GoogleMapAdapter);
  }

  window.GoogleMapAdapter = GoogleMapAdapter;
})(window, jQuery);


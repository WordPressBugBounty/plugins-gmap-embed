/**
 * Microsoft Azure Maps Web SDK v3 Engine Adapter
 * Implements WGMMapAdapter for Azure Maps Vector Canvas
 * @since 2.0.0
 */
(function (window, $) {
  "use strict";

  if (typeof window.WGMMapAdapter !== "function") {
    console.error("WGM: WGMMapAdapter is not defined before loading AzureMapAdapter.");
    return;
  }

  function AzureMapAdapter() {
    window.WGMMapAdapter.call(this);
    this.infowindows = {};
    this.popup = null;
    this.circleLayer = null;
    this.circleSource = null;
  }

  AzureMapAdapter.prototype = Object.create(window.WGMMapAdapter.prototype);
  AzureMapAdapter.prototype.constructor = AzureMapAdapter;

  /**
   * Safe coordinate parser returning [longitude, latitude] for Azure Maps
   * (Standard GeoJSON format)
   * Prevents any InvalidValueError / NaN runtime issues
   */
  function normalizeAzurePosition(rawLat, rawLng) {
    var lat = 0;
    var lng = 0;

    if (rawLat !== undefined && rawLng !== undefined) {
      lat = parseFloat(rawLat);
      lng = parseFloat(rawLng);
    } else if (typeof rawLat === "string" && rawLat.indexOf(",") !== -1) {
      var parts = rawLat.split(",");
      lat = parseFloat(parts[0]);
      lng = parseFloat(parts[1]);
    } else if (rawLat && typeof rawLat === "object") {
      lat = typeof rawLat.lat === "function" ? rawLat.lat() : parseFloat(rawLat.lat);
      lng = typeof rawLat.lng === "function" ? rawLat.lng() : parseFloat(rawLat.lng);
    }

    if (isNaN(lat)) lat = 0.0;
    if (isNaN(lng)) lng = 0.0;

    // GeoJSON convention: [longitude, latitude]
    return [lng, lat];
  }

  /**
   * Initialize Azure Maps Web SDK Canvas
   * @param {HTMLElement|string} mapDiv
   * @param {Object} data
   */
  AzureMapAdapter.prototype.init = function (mapDiv, data) {
    if (typeof atlas === "undefined" || !atlas.Map) {
      console.error("WGM: Microsoft Azure Maps SDK (atlas.min.js) is not available.");
      return null;
    }

    var container = typeof mapDiv === "string" ? document.getElementById(mapDiv) : mapDiv;
    if (!container) {
      console.error("WGM: Azure map container not found.");
      return null;
    }

    // Ensure container has styling and height
    $(container).addClass("wgm-azure-map-container");

    var engineConfig = (data && data.engine_config) || (window.wgm_l && window.wgm_l.engine_config) || {};
    var subscriptionKey = (data && data.azure_key) ||
                          engineConfig.subscription_key ||
                          (window.wgm_l && window.wgm_l.azure_key) || "";

    var centerCoords = normalizeAzurePosition(
      data.map_center ? data.map_center.lat : 40.7128,
      data.map_center ? data.map_center.lng : -74.0060
    );

    var initialZoom = parseInt(data.map_zoom, 10);
    if (isNaN(initialZoom) || initialZoom < 1) initialZoom = 12;

    var azureStyle = data.azure_style || engineConfig.style || (window.wgm_l && window.wgm_l.azure_style) || "road";

    var mapOptions = {
      center: centerCoords,
      zoom: initialZoom,
      style: azureStyle,
      showLogo: true,
      showFeedbackLink: false,
      authOptions: {
        authType: "subscriptionKey",
        subscriptionKey: subscriptionKey,
      },
    };

    if (data.language) {
      mapOptions.language = data.language;
    }

    // Interaction controls
    if (data.options) {
      if (data.options.disable_mouse_wheel_zoom === "Y") {
        mapOptions.scrollZoomInteraction = false;
      }
      if (data.options.disable_mouse_dragging === "Y") {
        mapOptions.dragPanInteraction = false;
      }
      if (data.options.disable_mouse_double_click_zooming === "Y") {
        mapOptions.doubleClickZoomInteraction = false;
      }
    }

    this.map = new atlas.Map(container, mapOptions);

    var self = this;

    function toAzureControlPosition(posVal, defaultPos) {
      var raw = (posVal || "").toUpperCase();
      if (raw.indexOf("LEFT") !== -1 && raw.indexOf("BOTTOM") !== -1) return atlas.ControlPosition.BottomLeft;
      if (raw.indexOf("RIGHT") !== -1 && raw.indexOf("BOTTOM") !== -1) return atlas.ControlPosition.BottomRight;
      if (raw.indexOf("LEFT") !== -1) return atlas.ControlPosition.TopLeft;
      if (raw.indexOf("RIGHT") !== -1) return atlas.ControlPosition.TopRight;
      if (raw.indexOf("BOTTOM") !== -1) return atlas.ControlPosition.BottomLeft;
      return defaultPos || atlas.ControlPosition.TopRight;
    }

    function AzureFullscreenControl(targetElement) {
      this._target = targetElement;
    }
    AzureFullscreenControl.prototype.onAdd = function (map) {
      var container = document.createElement("div");
      container.className = "azure-maps-control-container wgm-azure-fullscreen-control";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wgm-azure-fullscreen-btn";
      btn.title = "Toggle Fullscreen";
      btn.setAttribute("aria-label", "Toggle Fullscreen");
      btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>';
      var target = this._target || map.getMapContainer();
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        if (!document.fullscreenElement && !document.webkitFullscreenElement) {
          if (target.requestFullscreen) target.requestFullscreen();
          else if (target.webkitRequestFullscreen) target.webkitRequestFullscreen();
        } else {
          if (document.exitFullscreen) document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        }
      });
      container.appendChild(btn);
      this._container = container;
      return container;
    };
    AzureFullscreenControl.prototype.onRemove = function () {
      if (this._container && this._container.parentNode) {
        this._container.parentNode.removeChild(this._container);
      }
    };

    // Add controls once map is ready
    this.map.events.add("ready", function () {
      var opts = data.options || {};

      // Zoom control
      if (opts.zoom_control !== false) {
        var zoomPos = toAzureControlPosition(opts.zoom_control_pos, atlas.ControlPosition.TopRight);
        self.map.controls.add(new atlas.control.ZoomControl(), { position: zoomPos });
      }

      // Compass & Pitch control
      if (opts.rotate_control) {
        var rotatePos = toAzureControlPosition(opts.rotate_control_pos, atlas.ControlPosition.TopRight);
        self.map.controls.add([new atlas.control.CompassControl(), new atlas.control.PitchControl()], {
          position: rotatePos,
        });
      }

      // Style control picker
      if (opts.map_type_control) {
        var stylePos = toAzureControlPosition(opts.map_type_control_pos, atlas.ControlPosition.TopRight);
        self.map.controls.add(
          new atlas.control.StyleControl({
            mapStyles: [
              "road",
              "satellite",
              "satellite_road_labels",
              "grayscale_dark",
              "grayscale_light",
              "night",
              "road_shaded_relief",
              "high_contrast_dark",
            ],
          }),
          { position: stylePos }
        );
      }

      // Scale control
      if (opts.scale_control && atlas.control && atlas.control.ScaleControl) {
        var scalePos = toAzureControlPosition(opts.scale_control_pos, atlas.ControlPosition.BottomLeft);
        self.map.controls.add(new atlas.control.ScaleControl({ style: "bar" }), { position: scalePos });
      }

      // Fullscreen control
      if (opts.fullscreen_control) {
        var fsPos = toAzureControlPosition(opts.fullscreen_control_pos, atlas.ControlPosition.TopRight);
        self.map.controls.add(new AzureFullscreenControl(container), { position: fsPos });
      }
    });

    return this.map;
  };

  /**
   * Set Map Center
   * @param {number} lat
   * @param {number} lng
   */
  AzureMapAdapter.prototype.setView = function (lat, lng, zoom) {
    if (this.map) {
      var pos = normalizeAzurePosition(lat, lng);
      var camOpts = {
        center: pos,
        type: "ease",
        duration: 400,
      };
      if (zoom !== undefined && zoom !== null) {
        camOpts.zoom = parseInt(zoom, 10);
      }
      this.map.setCamera(camOpts);
    }
  };

  AzureMapAdapter.prototype.setCenter = function (lat, lng, zoom) {
    if (this.map) {
      if (zoom !== undefined && zoom !== null) {
        this.setView(lat, lng, zoom);
      } else {
        var pos = normalizeAzurePosition(lat, lng);
        this.map.setCamera({
          center: pos,
          type: "ease",
          duration: 400,
        });
      }
    }
  };

  /**
   * Set Map Zoom
   * @param {number} zoom
   */
  AzureMapAdapter.prototype.setZoom = function (zoom) {
    if (this.map) {
      this.map.setCamera({
        zoom: parseInt(zoom, 10),
        type: "ease",
        duration: 300,
      });
    }
  };

  /**
   * Set Options
   * @param {Object} options
   */
  AzureMapAdapter.prototype.setOptions = function (options) {
    if (this.map && options) {
      if (options.style) {
        this.map.setStyle({ style: options.style });
      }
    }
  };

  /**
   * Add Marker to Azure Map
   * @param {Object} markerData
   * @param {Function} onClick
   * @returns {Object}
   */
  AzureMapAdapter.prototype.addMarker = function (markerData, onClick) {
    if (!this.map || typeof atlas === "undefined") return null;

    var pos = normalizeAzurePosition(
      markerData.lat_lng ? markerData.lat_lng : markerData.lat,
      markerData.lat_lng ? undefined : markerData.lng
    );

    var markerOptions = {
      position: pos,
      text: markerData.marker_name || "",
    };

    // Custom icon handling
    var hasCustomIcon = markerData.icon &&
      markerData.icon.length > 0 &&
      markerData.icon.indexOf("spotlight-poi2.png") === -1 &&
      markerData.icon.indexOf("admin/assets/images/markers/default.png") === -1;

    if (hasCustomIcon) {
      var customHtml =
        '<div class="wgm-azure-marker-custom" title="' +
        $('<div>').text(markerData.marker_name || '').html() +
        '">' +
        '<img src="' +
        markerData.icon +
        '" alt="marker" />' +
        '</div>';

      markerOptions.htmlContent = customHtml;
    } else {
      markerOptions.color = "#ef4444";
    }

    var marker = new atlas.HtmlMarker(markerOptions);
    marker.wgm_data = markerData;
    marker._position = pos;

    // Emulate getPosition() for Google Maps / Store Locator parity
    marker.getPosition = function () {
      var p = marker.getOptions().position;
      if (typeof window.wgm_create_lat_lng_adapter === "function") {
        return window.wgm_create_lat_lng_adapter(p[1], p[0]);
      }
      var latFn = function () { return p[1]; };
      var lngFn = function () { return p[0]; };
      latFn.valueOf = function () { return p[1]; };
      latFn.toString = function () { return String(p[1]); };
      lngFn.valueOf = function () { return p[0]; };
      lngFn.toString = function () { return String(p[0]); };
      return {
        lat: latFn,
        lng: lngFn,
      };
    };

    // Emulate setVisible() for store locator filtering
    var self = this;
    marker.setVisible = function (visible) {
      if (visible) {
        if (!marker._isOnMap) {
          self.map.markers.add(marker);
          marker._isOnMap = true;
        }
      } else {
        if (marker._isOnMap) {
          self.map.markers.remove(marker);
          marker._isOnMap = false;
        }
      }
    };
    marker.getVisible = function () {
      return marker._isOnMap !== false;
    };

    // Emulate setMap() for cleanup compatibility
    marker.setMap = function (m) {
      marker.setVisible(!!m);
    };

    // Parity: addListener and on for Google Maps & Leaflet compatibility
    marker.addListener = function (eventName, handler) {
      if (self.map && self.map.events) {
        self.map.events.add(eventName, marker, function (e) {
          handler(e);
        });
      }
    };
    marker.on = marker.addListener;

    // Parity: openPopup and closePopup
    marker.openPopup = function () {
      var key = markerData.id || markerData.marker_idx;
      var iwContent = self.getInfoWindowContent
        ? self.getInfoWindowContent(key, markerData)
        : null;
      if (!iwContent && window.wgm_front && typeof window.wgm_front.getInfoWindowContent === "function") {
        var mapId = (self.map && self.map._wgm_id) || (markerData && markerData.map_id);
        if (mapId) {
          iwContent = window.wgm_front.getInfoWindowContent(mapId, markerData);
        }
      }
      return self.openInfoWindow(key, iwContent, marker);
    };

    marker.closePopup = function () {
      var key = markerData.id || markerData.marker_idx;
      return self.closeInfoWindow(key);
    };

    this.map.markers.add(marker);
    marker._isOnMap = true;

    var markerKey = markerData.id || markerData.marker_idx;
    this.markers[markerKey] = marker;

    if (typeof onClick === "function") {
      marker.addListener("click", function (e) {
        onClick(marker, e);
      });
    }

    return marker;
  };

  /**
   * Remove a single marker
   * @param {string|number} markerKey
   */
  AzureMapAdapter.prototype.removeMarker = function (markerKey) {
    if (this.markers[markerKey]) {
      this.map.markers.remove(this.markers[markerKey]);
      delete this.markers[markerKey];
    }
    if (this.infowindows[markerKey]) {
      if (typeof this.infowindows[markerKey].close === "function") {
        this.infowindows[markerKey].close();
      }
      delete this.infowindows[markerKey];
    }
  };

  /**
   * Clear all markers
   */
  AzureMapAdapter.prototype.clearMarkers = function () {
    var self = this;
    Object.keys(this.markers).forEach(function (key) {
      if (self.markers[key]) {
        self.map.markers.remove(self.markers[key]);
      }
    });
    this.markers = {};
    this.closeAllInfoWindows();
  };

  /**
   * Open Popup / InfoWindow (Image 1 Parity: Full YouTube iframe and media support)
   * @param {string|number} markerKey
   * @param {string} content
   * @param {Object} anchorMarker
   * @returns {Object}
   */
  AzureMapAdapter.prototype.openInfoWindow = function (markerKey, content, anchorMarker) {
    var target = anchorMarker || this.markers[markerKey];
    if (!target || !this.map) return null;

    this.closeAllInfoWindows();

    var pos = null;
    if (target.getOptions && typeof target.getOptions === "function") {
      var opts = target.getOptions();
      if (opts && opts.position) {
        pos = opts.position;
      }
    }
    if (!pos && target._position) {
      pos = target._position;
    }
    if (!pos && target.wgm_data) {
      pos = normalizeAzurePosition(
        target.wgm_data.lat_lng ? target.wgm_data.lat_lng : target.wgm_data.lat,
        target.wgm_data.lat_lng ? undefined : target.wgm_data.lng
      );
    }
    if (!pos) return null;

    if (!this.popup) {
      this.popup = new atlas.Popup({
        pixelOffset: [0, -32],
        closeButton: true,
        fillColor: "#ffffff",
      });
    }

    var popupHtml = '<div class="wgm-azure-popup-content">' + (content || "") + '</div>';
    this.popup.setOptions({
      content: popupHtml,
      position: pos,
    });

    if (!this.popup.isOpen()) {
      this.popup.open(this.map);
    }

    this.infowindows[markerKey] = this.popup;

    return this.popup;
  };

  /**
   * Close a specific info window
   * @param {string|number} markerKey
   */
  AzureMapAdapter.prototype.closeInfoWindow = function (markerKey) {
    if (this.popup && this.popup.isOpen()) {
      this.popup.close();
    }
    if (this.infowindows[markerKey]) {
      if (typeof this.infowindows[markerKey].close === "function") {
        this.infowindows[markerKey].close();
      }
      delete this.infowindows[markerKey];
    }
  };

  /**
   * Close all active popups
   */
  AzureMapAdapter.prototype.closeAllInfoWindows = function () {
    if (this.popup && this.popup.isOpen()) {
      this.popup.close();
    }
    var self = this;
    Object.keys(this.infowindows).forEach(function (key) {
      if (self.infowindows[key] && typeof self.infowindows[key].close === "function") {
        self.infowindows[key].close();
      }
    });
    this.infowindows = {};
  };

  /**
   * Draw Radius Circle
   * @param {number} lat
   * @param {number} lng
   * @param {number} radiusKm
   * @param {Object} styles
   */
  AzureMapAdapter.prototype.drawCircle = function (lat, lng, radiusKm, styles) {
    if (!this.map || typeof atlas === "undefined") return null;

    styles = styles || {};
    var centerPos = normalizeAzurePosition(lat, lng);
    var radiusMeters = parseFloat(radiusKm) * 1000;

    // Generate regular polygon points for circle
    var points = [];
    var steps = 64;
    var d2r = Math.PI / 180;
    var r2d = 180 / Math.PI;
    var earthRadius = 6378137; // meters

    var cLat = centerPos[1] * d2r;
    var cLng = centerPos[0] * d2r;
    var d = radiusMeters / earthRadius;

    for (var i = 0; i <= steps; i++) {
      var bearing = (i * 360 / steps) * d2r;
      var pLat = Math.asin(Math.sin(cLat) * Math.cos(d) + Math.cos(cLat) * Math.sin(d) * Math.cos(bearing));
      var pLng = cLng + Math.atan2(Math.sin(bearing) * Math.sin(d) * Math.cos(cLat), Math.cos(d) - Math.sin(cLat) * Math.sin(pLat));
      points.push([pLng * r2d, pLat * r2d]);
    }

    var polygon = new atlas.data.Polygon([points]);

    if (!this.circleSource) {
      this.circleSource = new atlas.source.DataSource();
      this.map.sources.add(this.circleSource);

      this.circleLayer = new atlas.layer.PolygonLayer(this.circleSource, null, {
        fillColor: styles.fill_color || "#0d9488",
        fillOpacity: parseFloat(styles.fill_opacity) || 0.2,
      });

      var outlineLayer = new atlas.layer.LineLayer(this.circleSource, null, {
        strokeColor: styles.stroke_color || "#0d9488",
        strokeWidth: parseInt(styles.stroke_weight, 10) || 2,
        strokeOpacity: parseFloat(styles.stroke_opacity) || 0.8,
      });

      this.map.layers.add([this.circleLayer, outlineLayer]);
    }

    var self = this;
    this.circleSource.clear();
    this.circleSource.add(new atlas.data.Feature(polygon));
    this.circle = polygon;

    polygon.setMap = function (m) {
      if (!m && self.circleSource) {
        self.circleSource.clear();
      }
    };

    return polygon;
  };

  /**
   * Remove circle from map
   */
  AzureMapAdapter.prototype.removeCircle = function () {
    if (this.circleSource) {
      this.circleSource.clear();
    }
    this.circle = null;
  };

  /**
   * Fit Map to Markers Bounding Box
   * @param {Object|Array} customBounds
   */
  AzureMapAdapter.prototype.fitBounds = function (customBounds) {
    if (!this.map || typeof atlas === "undefined") return;

    var positions = [];

    if (customBounds && customBounds.positions) {
      positions = customBounds.positions;
    } else if (Array.isArray(customBounds)) {
      customBounds.forEach(function (m) {
        if (m && m._position) {
          positions.push(m._position);
        } else if (m && typeof m.getPosition === "function") {
          var pos = m.getPosition();
          var lat = typeof pos.lat === "function" ? pos.lat() : pos.lat;
          var lng = typeof pos.lng === "function" ? pos.lng() : pos.lng;
          if (!isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng))) {
            positions.push([parseFloat(lng), parseFloat(lat)]);
          }
        }
      });
    } else {
      var self = this;
      Object.keys(this.markers).forEach(function (key) {
        var m = self.markers[key];
        if (m && m._position) {
          positions.push(m._position);
        }
      });
    }

    if (positions.length === 0) return;

    if (positions.length === 1) {
      this.map.setCamera({
        center: positions[0],
        zoom: 14,
        type: "ease",
      });
      return;
    }

    var bbox = atlas.data.BoundingBox.fromPositions(positions);
    this.map.setCamera({
      bounds: bbox,
      padding: 40,
      type: "ease",
    });
  };

  // Register Azure Maps adapter with factory
  if (window.wgm_engine_factory) {
    window.wgm_engine_factory.registerEngine("azure_maps", AzureMapAdapter);
  }

  window.AzureMapAdapter = AzureMapAdapter;
})(window, jQuery);


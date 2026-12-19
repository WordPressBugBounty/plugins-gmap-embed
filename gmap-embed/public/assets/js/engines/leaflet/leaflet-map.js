/**
 * Leaflet Map Engine Adapter
 * Implements WGMMapAdapter for OpenFreeMap, OpenStreetMap, and Custom Tile providers.
 *
 * @since 2.0.0
 */
(function (window, $) {
  "use strict";

  if (typeof window.WGMMapAdapter !== "function") {
    console.error("WGM: WGMMapAdapter is not defined before loading LeafletMapAdapter.");
    return;
  }

  function LeafletMapAdapter() {
    window.WGMMapAdapter.call(this);
    this.tileLayer = null;
    this.circle = null;
    this.tileErrorCount = 0;
  }

  LeafletMapAdapter.prototype = Object.create(window.WGMMapAdapter.prototype);
  LeafletMapAdapter.prototype.constructor = LeafletMapAdapter;

  /**
   * Detect if a URL is an OGC WMS endpoint.
   *
   * @param {string} url
   * @return {boolean}
   */
  function isWmsUrl(url) {
    if (!url || typeof url !== "string") return false;
    if (url.indexOf("{z}") !== -1 || url.indexOf("{x}") !== -1) return false;
    var lower = url.toLowerCase();
    return (
      lower.indexOf("service=wms") !== -1 ||
      lower.indexOf("service?") !== -1 ||
      lower.indexOf("wms") !== -1 ||
      lower.indexOf("geoserver") !== -1 ||
      lower.indexOf("mapserver") !== -1 ||
      lower.indexOf("terrestris") !== -1
    );
  }

  /**
   * Factory to create appropriate Leaflet tile layer (WMS vs. standard XYZ).
   *
   * @param {string} url
   * @param {Object} options
   * @return {L.TileLayer|L.TileLayer.WMS}
   */
  function createLeafletTileLayer(url, options) {
    options = options || {};

    if (isWmsUrl(url)) {
      var cleanBaseUrl = url.replace(/[?&]+$/, "");
      var queryParams = {};
      var qIndex = cleanBaseUrl.indexOf("?");
      if (qIndex !== -1) {
        var qs = cleanBaseUrl.substring(qIndex + 1);
        cleanBaseUrl = cleanBaseUrl.substring(0, qIndex);
        var pairs = qs.split("&");
        for (var i = 0; i < pairs.length; i++) {
          if (pairs[i]) {
            var parts = pairs[i].split("=");
            var k = decodeURIComponent(parts[0]);
            var v = parts.length > 1 ? decodeURIComponent(parts.slice(1).join("=")) : "";
            queryParams[k.toLowerCase()] = v;
          }
        }
      }

      var isTerrestris = cleanBaseUrl.toLowerCase().indexOf("terrestris") !== -1 || url.toLowerCase().indexOf("terrestris") !== -1;
      var defaultLayers = isTerrestris ? "OSM-WMS" : "0";
      var defaultAttribution = isTerrestris
        ? '&copy; <a href="https://www.terrestris.de" target="_blank" rel="noopener">terrestris</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
        : (options.attribution || "&copy; Custom WMS Server");

      var wmsOptions = {
        layers: queryParams.layers || queryParams.layer || defaultLayers,
        styles: queryParams.styles || queryParams.style || "",
        format: queryParams.format || "image/png",
        transparent: queryParams.transparent !== "false",
        version: queryParams.version || "1.1.1",
        attribution: options.attribution || defaultAttribution,
        maxZoom: options.maxZoom || 18,
      };

      for (var paramKey in queryParams) {
        if (queryParams.hasOwnProperty(paramKey)) {
          if (!wmsOptions.hasOwnProperty(paramKey) && paramKey !== "service" && paramKey !== "request") {
            wmsOptions[paramKey] = queryParams[paramKey];
          }
        }
      }

      return L.tileLayer.wms(cleanBaseUrl, wmsOptions);
    }

    var tileOptions = {
      attribution: options.attribution || '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      maxZoom: options.maxZoom || 18,
      subdomains: options.subdomains || [],
    };
    if (url.indexOf("{r}") !== -1) {
      tileOptions.r = (window.devicePixelRatio && window.devicePixelRatio > 1) ? "@2x" : "";
    }
    return L.tileLayer(url, tileOptions);
  }

  /**
   * Initialize Leaflet map on container
   *
   * @param {HTMLElement} mapDiv
   * @param {Object} data
   */
  LeafletMapAdapter.prototype.init = function (mapDiv, data) {
    if (typeof L === "undefined") {
      console.error("WGM: Leaflet (L) library is not loaded.");
      return null;
    }

    var self = this;
    var rawConfig = (data && data.engine_config) || (window.wgm_l && window.wgm_l.engine_config) || {};
    var engineConfig = (rawConfig.engine) ? rawConfig.engine : rawConfig;
    var defaultTileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
    var tileUrl = engineConfig.tile_url || defaultTileUrl;
    var attribution = engineConfig.attribution || '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
    var subdomains = (engineConfig.subdomains && engineConfig.subdomains.length > 0) ? engineConfig.subdomains : [];

    // Universal OpenStreetMap sanitization:
    // Completely strips {s} and {a-c} subdomains and forces subdomains = []
    // Eliminates net::ERR_NAME_NOT_RESOLVED regardless of incoming DB or localized source
    if (typeof tileUrl === "string" && tileUrl.indexOf("tile.openstreetmap.org") !== -1) {
      tileUrl = tileUrl.replace(/https?:\/\/(\{[a-z0-9-]+\}\.)?tile\.openstreetmap\.org/i, "https://tile.openstreetmap.org");
      subdomains = [];
    }
    var maxZoom = parseInt(engineConfig.max_zoom, 10) || 19;

    // Set Leaflet default image path
    var leafletImages = engineConfig.leaflet_images || (window.wgm_l && window.wgm_l.leaflet_images) || (window.wgm_l && window.wgm_l.plugin_url ? window.wgm_l.plugin_url + "admin/assets/third-party/leaflet/images/" : "");
    if (leafletImages && typeof L !== "undefined" && L.Icon && L.Icon.Default) {
      L.Icon.Default.imagePath = leafletImages;
    }

    // Intercept L.latLng to support objects with function getters (e.g. pos.lat())
    if (typeof L !== "undefined" && L.latLng && !L._wgm_patched_latlng) {
      var origLatLng = L.latLng;
      L.latLng = function (a, b, c) {
        if (a && typeof a.lat === "function" && typeof a.lng === "function") {
          return origLatLng.call(L, a.lat(), a.lng(), c);
        }
        return origLatLng.apply(L, arguments);
      };
      L._wgm_patched_latlng = true;
    }

    var centerLat = data.map_center ? parseFloat(data.map_center.lat) : 40.7336;
    var centerLng = data.map_center ? parseFloat(data.map_center.lng) : -74.0279;
    var zoomLevel = data.map_zoom ? parseInt(data.map_zoom, 10) : 10;

    var mapOptions = {
      center: [centerLat, centerLng],
      zoom: zoomLevel,
      maxZoom: maxZoom,
      scrollWheelZoom: data.options.disable_mouse_wheel_zoom !== "Y",
      dragging: data.options.disable_mouse_dragging !== "Y",
      doubleClickZoom: data.options.disable_mouse_double_click_zooming !== "Y",
      zoomControl: !!data.options.zoom_control,
      attributionControl: true,
    };

    // Safeguard against re-initialization on existing container
    if (mapDiv._leaflet_id) {
      try {
        if (this.map && typeof this.map.remove === "function") {
          this.map.remove();
        }
      } catch (e) {
        // Suppress error
      }
      mapDiv._leaflet_id = null;
    }

    // Initialize map
    this.map = L.map(mapDiv, mapOptions);

    // Reposition zoom control if specified
    if (data.options.zoom_control && data.options.zoom_control_pos && this.map.zoomControl) {
      var pos = "topright";
      var p = data.options.zoom_control_pos.toLowerCase();
      if (p.indexOf("top_left") !== -1) pos = "topleft";
      else if (p.indexOf("bottom_left") !== -1) pos = "bottomleft";
      else if (p.indexOf("bottom_right") !== -1) pos = "bottomright";
      this.map.zoomControl.setPosition(pos);
    }

    // Fullscreen control
    if (data.options.fullscreen_control) {
      var fsPos = "topright";
      var fsRaw = (data.options.fullscreen_control_pos || "").toLowerCase();
      if (fsRaw.indexOf("top_left") !== -1) fsPos = "topleft";
      else if (fsRaw.indexOf("bottom_left") !== -1) fsPos = "bottomleft";
      else if (fsRaw.indexOf("bottom_right") !== -1) fsPos = "bottomright";

      var FullscreenControl = L.Control.extend({
        options: { position: fsPos },
        onAdd: function (map) {
          var container = L.DomUtil.create("div", "leaflet-bar leaflet-control wgm-leaflet-fullscreen-control");
          var btn = L.DomUtil.create("a", "wgm-fullscreen-btn", container);
          btn.href = "#";
          btn.title = "Toggle Fullscreen";
          btn.setAttribute("role", "button");
          btn.setAttribute("aria-label", "Toggle Fullscreen");

          var expandSvg = '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>';
          var contractSvg = '<svg viewBox="0 0 24 24"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>';

          btn.innerHTML = expandSvg;

          L.DomEvent.disableClickPropagation(container);
          L.DomEvent.disableScrollPropagation(container);

          L.DomEvent.on(btn, "click", function (e) {
            L.DomEvent.stop(e);
            var elem = mapDiv;
            if (!document.fullscreenElement && !document.webkitFullscreenElement) {
              if (elem.requestFullscreen) {
                elem.requestFullscreen();
              } else if (elem.webkitRequestFullscreen) {
                elem.webkitRequestFullscreen();
              }
            } else {
              if (document.exitFullscreen) {
                document.exitFullscreen();
              } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
              }
            }
          });

          var onFsChange = function () {
            var isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
            btn.innerHTML = isFs ? contractSvg : expandSvg;
            setTimeout(function () {
              map.invalidateSize();
            }, 150);
          };

          document.addEventListener("fullscreenchange", onFsChange);
          document.addEventListener("webkitfullscreenchange", onFsChange);

          return container;
        }
      });

      new FullscreenControl().addTo(this.map);
    }

    // Scale control
    if (data.options.scale_control) {
      var scPos = "bottomleft";
      var scRaw = (data.options.scale_control_pos || "").toLowerCase();
      if (scRaw.indexOf("top_left") !== -1) scPos = "topleft";
      else if (scRaw.indexOf("top_right") !== -1) scPos = "topright";
      else if (scRaw.indexOf("bottom_right") !== -1) scPos = "bottomright";

      L.control.scale({ position: scPos, metric: true, imperial: true }).addTo(this.map);
    }

    // Add Tile Layer (supports both standard XYZ templates and OGC WMS endpoints)
    var tileOptions = {
      attribution: attribution,
      maxZoom: maxZoom,
      subdomains: subdomains,
    };

    this.tileLayer = createLeafletTileLayer(tileUrl, tileOptions).addTo(this.map);

    // Tile error detection for automatic autonomous fallback
    this.tileLayer.on("tileerror", function (error) {
      self.tileErrorCount++;
      if (self.tileErrorCount >= 3 && !self._fallbackTriggered) {
        self.triggerFallback();
      }
    });

    // Invalidate size after DOM settles (theme cross-compatibility)
    setTimeout(function () {
      if (self.map) self.map.invalidateSize();
    }, 250);

    return this.map;
  };

  /**
   * Automatic Cascading Tile Fallback mechanism
   */
  LeafletMapAdapter.prototype.triggerFallback = function () {
    if (this._fallbackStage === undefined) {
      this._fallbackStage = 0;
    }

    var fallbackList = [
      {
        name: "ESRI World Street Map",
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS',
        subdomains: [],
        maxZoom: 18
      },
      {
        name: "CartoDB Voyager",
        url: "https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>',
        subdomains: [],
        maxZoom: 19
      },
      {
        name: "OSM France HOT",
        url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, Tiles style by <a href="https://www.hotosm.org/" target="_blank" rel="noopener">HOT</a> hosted by <a href="https://openstreetmap.fr/" target="_blank" rel="noopener">OSM France</a>',
        subdomains: ["a", "b"],
        maxZoom: 19
      }
    ];

    if (this._fallbackStage >= fallbackList.length) {
      console.warn("WGM: All tile server fallbacks exhausted.");
      return;
    }

    var nextFallback = fallbackList[this._fallbackStage];
    this._fallbackStage++;
    this.tileErrorCount = 0;

    console.warn("WGM: Tile server failure detected. Switching to resilient fallback (" + nextFallback.name + "): " + nextFallback.url);
    try {
      if (this.tileLayer && this.map) {
        this.map.removeLayer(this.tileLayer);
      }
      var self = this;
      var tileOpts = {
        attribution: nextFallback.attribution,
        maxZoom: nextFallback.maxZoom
      };
      if (nextFallback.subdomains && nextFallback.subdomains.length > 0) {
        tileOpts.subdomains = nextFallback.subdomains;
      }
      this.tileLayer = L.tileLayer(nextFallback.url, tileOpts).addTo(this.map);

      this.tileLayer.on("tileerror", function (error) {
        self.tileErrorCount++;
        if (self.tileErrorCount >= 3) {
          self.triggerFallback();
        }
      });
    } catch (e) {
      console.error("WGM: Failed to switch to fallback tile layer", e);
    }
  };

  LeafletMapAdapter.prototype.setView = function (lat, lng, zoom) {
    if (this.map) {
      var targetLat = parseFloat(lat);
      var targetLng = parseFloat(lng);
      var targetZoom = (zoom !== undefined && zoom !== null) ? parseInt(zoom, 10) : this.map.getZoom();
      if (this.map.getZoom() !== targetZoom) {
        this.map.setView([targetLat, targetLng], targetZoom, { animate: true });
      } else {
        this.map.panTo([targetLat, targetLng], { animate: true, duration: 0.5 });
      }
    }
  };

  LeafletMapAdapter.prototype.setCenter = function (lat, lng, zoom) {
    if (this.map) {
      if (zoom !== undefined && zoom !== null) {
        this.setView(lat, lng, zoom);
      } else {
        this.map.panTo([parseFloat(lat), parseFloat(lng)]);
      }
    }
  };

  LeafletMapAdapter.prototype.setZoom = function (zoom) {
    if (this.map && zoom !== undefined && zoom !== null) {
      var targetZoom = parseInt(zoom, 10);
      if (this.map.getZoom() !== targetZoom) {
        this.map.setZoom(targetZoom);
      }
    }
  };

  LeafletMapAdapter.prototype.addMarker = function (markerData, onClick) {
    if (!this.map || typeof L === "undefined") return null;

    var coords = markerData.lat_lng ? markerData.lat_lng.split(",") : [markerData.lat, markerData.lng];
    var lat = parseFloat(coords[0]);
    var lng = parseFloat(coords[1]);

    if (isNaN(lat) || isNaN(lng)) return null;

    var markerOptions = {
      title: markerData.marker_name || "",
    };

    // Icon handling: Use Leaflet default blue pin unless an explicit custom icon is set
    var hasCustomIcon = markerData.icon &&
      markerData.icon.length > 0 &&
      markerData.icon.indexOf("spotlight-poi2.png") === -1 &&
      markerData.icon.indexOf("admin/assets/images/markers/default.png") === -1;

    if (hasCustomIcon) {
      markerOptions.icon = L.icon({
        iconUrl: markerData.icon,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32],
      });
    } else {
      markerOptions.icon = new L.Icon.Default();
    }

    var marker = L.marker([lat, lng], markerOptions).addTo(this.map);
    marker.wgm_data = markerData;

    // Emulate getPosition() for backward-compatibility with store locator
    marker.getPosition = function () {
      var ll = marker.getLatLng();
      if (typeof window.wgm_create_lat_lng_adapter === "function") {
        return window.wgm_create_lat_lng_adapter(ll.lat, ll.lng);
      }
      if (typeof google !== "undefined" && google.maps && typeof google.maps.LatLng === "function") {
        try {
          return new google.maps.LatLng(ll.lat, ll.lng);
        } catch (e) {}
      }
      var latFn = function () { return ll.lat; };
      var lngFn = function () { return ll.lng; };
      latFn.valueOf = function () { return ll.lat; };
      latFn.toString = function () { return String(ll.lat); };
      lngFn.valueOf = function () { return ll.lng; };
      lngFn.toString = function () { return String(ll.lng); };
      return {
        lat: ll.lat,
        lng: ll.lng,
        toGoogle: function () {
          return typeof google !== "undefined" && google.maps && typeof google.maps.LatLng === "function"
            ? new google.maps.LatLng(ll.lat, ll.lng)
            : { lat: ll.lat, lng: ll.lng };
        },
        toLeaflet: function () { return [ll.lat, ll.lng]; },
        toAzure: function () { return [ll.lng, ll.lat]; }
      };
    };

    // Emulate setVisible() for store locator filtering
    marker.setVisible = function (visible) {
      if (visible) {
        if (!marker._map && marker._originalMap) {
          marker.addTo(marker._originalMap);
        }
      } else {
        if (marker._map) {
          marker._originalMap = marker._map;
          marker.remove();
        }
      }
    };
    marker.getVisible = function () {
      return !!marker._map;
    };

    var markerKey = markerData.id || markerData.marker_idx;
    this.markers[markerKey] = marker;

    if (typeof onClick === "function") {
      marker.on("click", function (e) {
        onClick(marker, e);
      });
    }

    return marker;
  };

  LeafletMapAdapter.prototype.removeMarker = function (markerKey) {
    if (this.markers[markerKey]) {
      this.markers[markerKey].remove();
      delete this.markers[markerKey];
    }
  };

  LeafletMapAdapter.prototype.clearMarkers = function () {
    var self = this;
    Object.keys(this.markers).forEach(function (key) {
      if (self.markers[key]) {
        self.markers[key].remove();
      }
    });
    this.markers = {};
    this.closeAllInfoWindows();
  };

  LeafletMapAdapter.prototype.openInfoWindow = function (markerKey, content, anchorMarker) {
    var target = anchorMarker || this.markers[markerKey];
    if (!target || !this.map) return null;

    target.bindPopup(content, {
      maxWidth: 320,
      autoClose: true,
      closeOnClick: true,
      autoPan: false, // Prevents Leaflet popup from aborting ongoing map pan animation
    }).openPopup();

    var self = this;
    var ensurePopupVisible = function () {
      var popup = target.getPopup();
      if (!popup || !popup.isOpen() || !popup._container || !self.map) return;
      var mapRect = self.map.getContainer().getBoundingClientRect();
      var popRect = popup._container.getBoundingClientRect();
      var pad = 12;
      var dy = 0;
      if (popRect.top < mapRect.top + pad) {
        dy = popRect.top - (mapRect.top + pad);
      } else if (popRect.bottom > mapRect.bottom - pad) {
        dy = popRect.bottom - (mapRect.bottom - pad);
      }
      if (dy !== 0) {
        self.map.panBy([0, dy], { animate: true });
      }
    };

    if (this.map._animatingZoom || (this.map._panAnim && this.map._panAnim._inProgress)) {
      this.map.once('moveend', ensurePopupVisible);
    } else if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(ensurePopupVisible);
    } else {
      setTimeout(ensurePopupVisible, 0);
    }

    return target.getPopup();
  };

  LeafletMapAdapter.prototype.closeInfoWindow = function (markerKey) {
    if (this.markers[markerKey]) {
      this.markers[markerKey].closePopup();
    }
  };

  LeafletMapAdapter.prototype.closeAllInfoWindows = function () {
    if (this.map) {
      this.map.closePopup();
    }
  };

  LeafletMapAdapter.prototype.drawCircle = function (lat, lng, radiusKm, styles) {
    if (!this.map || typeof L === "undefined") return null;

    styles = styles || {};
    var radiusMeters = parseFloat(radiusKm) * 1000;
    var circleOptions = {
      radius: radiusMeters,
      color: styles.stroke_color || "#4285F4",
      opacity: parseFloat(styles.stroke_opacity) || 0.8,
      weight: parseInt(styles.stroke_weight, 10) || 2,
      fillColor: styles.fill_color || "#4285F4",
      fillOpacity: parseFloat(styles.fill_opacity) || 0.2,
    };

    if (this.circle) {
      this.circle.setLatLng([lat, lng]);
      this.circle.setRadius(radiusMeters);
      this.circle.setStyle(circleOptions);
      if (!this.circle._map) this.circle.addTo(this.map);
    } else {
      this.circle = L.circle([lat, lng], circleOptions).addTo(this.map);
    }

    return this.circle;
  };

  LeafletMapAdapter.prototype.removeCircle = function () {
    if (this.circle) {
      this.circle.remove();
      this.circle = null;
    }
  };

  LeafletMapAdapter.prototype.fitBounds = function (markersArray) {
    if (!this.map || !markersArray || markersArray.length === 0 || typeof L === "undefined") return;

    var bounds = L.latLngBounds([]);
    markersArray.forEach(function (m) {
      if (m && typeof m.getLatLng === "function" && m._map) {
        bounds.extend(m.getLatLng());
      }
    });

    if (bounds.isValid()) {
      this.map.fitBounds(bounds, {
        maxZoom: 15,
        padding: [30, 30],
      });
    }
  };

  // Register Leaflet adapter with factory for all supported Leaflet engines
  if (window.wgm_engine_factory) {
    window.wgm_engine_factory.registerEngine("leaflet_openfreemap", LeafletMapAdapter);
    window.wgm_engine_factory.registerEngine("leaflet_osm", LeafletMapAdapter);
    window.wgm_engine_factory.registerEngine("leaflet_stadia", LeafletMapAdapter);
    window.wgm_engine_factory.registerEngine("leaflet_maptiler", LeafletMapAdapter);
    window.wgm_engine_factory.registerEngine("leaflet_locationiq", LeafletMapAdapter);
    window.wgm_engine_factory.registerEngine("custom_tile", LeafletMapAdapter);
  }

  window.LeafletMapAdapter = LeafletMapAdapter;
})(window, jQuery);

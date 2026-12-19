/**
 * Map Engine Factory & Registry
 * @since 2.0.0
 */
(function (window) {
  "use strict";

  var adapters = {};
  var geocoders = {};
  var routers = {};

  window.wgm_engine_factory = {
    engines: adapters,
    geocoders: geocoders,
    routers: routers,

    /**
     * Register a map engine adapter
     * @param {string} engineId
     * @param {Function} adapterClass
     */
    registerEngine: function (engineId, adapterClass) {
      adapters[engineId] = adapterClass;
    },

    /**
     * Create an instance of a map engine adapter
     * @param {string} engineId
     * @returns {WGMMapAdapter}
     */
    createEngine: function (engineId) {
      var Adapter = adapters[engineId];

      // Family-aware fallback if the exact engineId is not registered
      if (!Adapter && typeof engineId === "string") {
        if (engineId.indexOf("leaflet_") === 0 || engineId === "custom_tile") {
          Adapter = adapters["leaflet_openfreemap"] ||
                    adapters["leaflet_osm"] ||
                    adapters["leaflet_stadia"] ||
                    adapters["leaflet_maptiler"] ||
                    adapters["leaflet_locationiq"] ||
                    adapters["custom_tile"] ||
                    window.LeafletMapAdapter;
        } else if (engineId === "azure_maps") {
          Adapter = adapters["azure_maps"] || window.AzureMapAdapter;
        } else if (engineId === "google_maps") {
          Adapter = adapters["google_maps"] || window.GoogleMapAdapter;
        }
      }

      // Final fallback to any registered adapter
      if (!Adapter) {
        Adapter = adapters["google_maps"] || adapters["leaflet_openfreemap"] || adapters["leaflet_osm"];
      }

      if (!Adapter) {
        throw new Error("WGM Engine: No adapter registered for engine: " + engineId);
      }
      return new Adapter();
    },

    /**
     * Register a geocoder provider
     * @param {string} geocoderId
     * @param {Object} geocoderObj
     */
    registerGeocoder: function (geocoderId, geocoderObj) {
      geocoders[geocoderId] = geocoderObj;
    },

    /**
     * Get a geocoder provider
     * @param {string} geocoderId
     * @returns {Object}
     */
    getGeocoder: function (geocoderId) {
      return geocoders[geocoderId] || geocoders["google"] || null;
    },

    /**
     * Alias for getGeocoder
     * @param {string} geocoderId
     * @returns {Object}
     */
    createGeocoder: function (geocoderId) {
      return this.getGeocoder(geocoderId);
    },

    /**
     * Register a directions provider
     * @param {string} routerId
     * @param {Object} routerObj
     */
    registerRouter: function (routerId, routerObj) {
      routers[routerId] = routerObj;
    },

    /**
     * Get a directions provider
     * @param {string} routerId
     * @returns {Object}
     */
    getRouter: function (routerId) {
      return routers[routerId] || routers["google"] || null;
    },

    /**
     * Alias for getRouter
     * @param {string} routerId
     * @returns {Object}
     */
    createRouter: function (routerId) {
      return this.getRouter(routerId);
    }
  };
})(window);


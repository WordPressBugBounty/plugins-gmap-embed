<?php

namespace WGMSRM\Traits;

use WGMSRM\Classes\Migration;

if (!defined('ABSPATH')) {
    exit;
}



/**
 * Trait Settings
 */
trait Settings
{

    /**
     * Sanitize the map language option.
     */
    public function wgm_sanitize_gmap_language($value)
    {
        $languages = function_exists('gmap_embed_get_languages') ? gmap_embed_get_languages() : array();
        $value = sanitize_text_field($value);
        return array_key_exists($value, $languages) ? $value : 'en';
    }

    /**
     * Settings section callback code(BLANK NOW)
     */
    public function gmap_embed_settings_section_callback()
    {
        // code...
    }

    /**
     * Custom CSS part markup
     */
    public function gmap_embed_s_custom_css_markup()
    { ?>
        <textarea rows="10" cols="100" name="wpgmap_s_custom_css"
            id="wpgmap_custom_css"><?php echo esc_textarea(get_option('wpgmap_s_custom_css')); ?></textarea>
        <p class="description" id="tagline-description" style="font-style: italic;">
            <?php esc_html_e('Add your custom CSS code if needed.', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Custom JS part markup
     */
    public function wpgmap_s_custom_js_markup()
    {
        ?>
        <textarea rows="10" cols="100" name="wpgmap_s_custom_js"
            id="wpgmap_custom_js"><?php echo esc_textarea(get_option('wpgmap_s_custom_js')); ?></textarea>
        <p class="description" id="tagline-description" style="font-style: italic;">
            <?php esc_html_e('Add your custom JS code if needed.', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Where Map API engine should be -> Markup
     *
     * @since 1.7.5
     */
    public function wgm_load_api_condition_markup()
    {
        ?>
        <select name="_wgm_load_map_api_condition" id="_wgm_load_map_api_condition">
            <option value="where-required" <?php selected(get_option('_wgm_load_map_api_condition'), 'where-required'); ?>>
                <?php esc_html_e('Where required', 'gmap-embed'); ?>
            </option>
            <option value="always" <?php selected(get_option('_wgm_load_map_api_condition'), 'always'); ?>>
                <?php esc_html_e('Always', 'gmap-embed'); ?>
            </option>
            <option value="only-front-end" <?php selected(get_option('_wgm_load_map_api_condition'), 'only-front-end'); ?>>
                <?php esc_html_e('Only Front End', 'gmap-embed'); ?>
            </option>
            <option value="only-back-end" <?php selected(get_option('_wgm_load_map_api_condition'), 'only-back-end'); ?>>
                <?php esc_html_e('Only Back End', 'gmap-embed'); ?>
            </option>
            <option value="never" <?php selected(get_option('_wgm_load_map_api_condition'), 'never'); ?>>
                <?php esc_html_e('Never', 'gmap-embed'); ?>
            </option>
        </select>
        <p class="description">
            <?php esc_html_e('Determines when the Google Maps JavaScript SDK is enqueued on pages (Google Maps only).', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Directions option -> Distance Unit
     *
     * @since 1.9.0
     */
    public function wgm_distance_unit()
    {
        ?>
        <select name="_wgm_distance_unit" id="_wgm_distance_unit">
            <option value="km" <?php selected(get_option('_wgm_distance_unit'), 'km'); ?>>
                <?php esc_html_e('Kilometers', 'gmap-embed'); ?>
            </option>
            <option value="mi" <?php selected(get_option('_wgm_distance_unit'), 'mi'); ?>>
                <?php esc_html_e('Miles', 'gmap-embed'); ?>
            </option>
        </select>
        <?php
    }

    /**
     * Category selection logic -> OR/AND
     *
     * @since 1.2
     */
    public function wgm_category_selection_logic_markup()
    {
        ?>
        <select name="wgm_category_selection_logic" id="wgm_category_selection_logic">
            <option value="OR" <?php selected(get_option('wgm_category_selection_logic', 'OR'), 'OR'); ?>>
                <?php esc_html_e('OR (Show if any category matches)', 'gmap-embed'); ?>
            </option>
            <option value="AND" <?php selected(get_option('wgm_category_selection_logic', 'OR'), 'AND'); ?>>
                <?php esc_html_e('AND (Show if all categories match)', 'gmap-embed'); ?>
            </option>
        </select>
        <p class="description">
            <?php esc_html_e('Choose how multiple selected categories should be filtered on the frontend.', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Map Engine markup
     *
     * @since 2.0.0
     */
    public function wgm_map_engine_markup()
    {
        $engine = get_option('_wgm_map_engine', 'google_maps');
        ?>
        <select name="_wgm_map_engine" id="_wgm_map_engine">
            <option value="google_maps" <?php selected($engine, 'google_maps'); ?>>
                <?php esc_html_e('Google Maps (Default)', 'gmap-embed'); ?>
            </option>
            <option value="leaflet_openfreemap" <?php selected(in_array($engine, array('leaflet_openfreemap', 'leaflet_osm'), true), true); ?>>
                <?php esc_html_e('OpenStreetMap / Leaflet (Free, No API Key)', 'gmap-embed'); ?>
            </option>
            <option value="leaflet_stadia" <?php selected($engine, 'leaflet_stadia'); ?>>
                <?php esc_html_e('Stadia Maps (Leaflet - API Key Required)', 'gmap-embed'); ?>
            </option>
            <option value="leaflet_maptiler" <?php selected($engine, 'leaflet_maptiler'); ?>>
                <?php esc_html_e('MapTiler (Leaflet - API Key Required)', 'gmap-embed'); ?>
            </option>
            <option value="leaflet_locationiq" <?php selected($engine, 'leaflet_locationiq'); ?>>
                <?php esc_html_e('LocationIQ (Leaflet - 1-Token Full Suite)', 'gmap-embed'); ?>
            </option>
            <option value="azure_maps" <?php selected($engine, 'azure_maps'); ?>>
                <?php esc_html_e('Microsoft Azure Maps (Enterprise)', 'gmap-embed'); ?>
            </option>
            <option value="custom_tile" <?php selected($engine, 'custom_tile'); ?>>
                <?php esc_html_e('Custom Tile Server (Leaflet)', 'gmap-embed'); ?>
            </option>
        </select>
        <p class="description">
            <?php esc_html_e('Select the default map rendering engine. Google Maps requires an API key. OpenStreetMap / Leaflet does not require an API key.', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Address & Geocoding Provider markup
     *
     * @since 2.0.0
     */
    public function wgm_address_provider_markup()
    {
        $provider = get_option('_wgm_address_provider', 'google');
        ?>
        <select name="_wgm_address_provider" id="_wgm_address_provider">
            <option value="google" <?php selected($provider, 'google'); ?>>
                <?php esc_html_e('Google Places & Geocoding (Default)', 'gmap-embed'); ?>
            </option>
            <option value="nominatim" <?php selected($provider, 'nominatim'); ?>>
                <?php esc_html_e('Nominatim / OpenStreetMap (Free, Caching Enabled)', 'gmap-embed'); ?>
            </option>
            <option value="locationiq" <?php selected($provider, 'locationiq'); ?>>
                <?php esc_html_e('LocationIQ (Requires API Key)', 'gmap-embed'); ?>
            </option>
            <option value="azure" <?php selected($provider, 'azure'); ?>>
                <?php esc_html_e('Microsoft Azure Maps (Enterprise Search & Autocomplete)', 'gmap-embed'); ?>
            </option>
        </select>
        <p class="description">
            <?php esc_html_e('Service used to autocomplete addresses and search locations.', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Directions & Routing Provider markup
     *
     * @since 2.0.0
     */
    public function wgm_directions_provider_markup()
    {
        $provider = get_option('_wgm_directions_provider', 'google');
        ?>
        <select name="_wgm_directions_provider" id="_wgm_directions_provider">
            <option value="google" <?php selected($provider, 'google'); ?>>
                <?php esc_html_e('Google Directions API (Default)', 'gmap-embed'); ?>
            </option>
            <option value="openrouteservice" <?php selected($provider, 'openrouteservice'); ?>>
                <?php esc_html_e('OpenRouteService (Requires API Key)', 'gmap-embed'); ?>
            </option>
            <option value="locationiq" <?php selected($provider, 'locationiq'); ?>>
                <?php esc_html_e('LocationIQ (Requires API Key)', 'gmap-embed'); ?>
            </option>
            <option value="azure" <?php selected($provider, 'azure'); ?>>
                <?php esc_html_e('Microsoft Azure Maps (Enterprise Turn-by-Turn)', 'gmap-embed'); ?>
            </option>
            <option value="osrm" <?php selected($provider, 'osrm'); ?>>
                <?php esc_html_e('OSRM (Open Source Routing Machine - Free Public)', 'gmap-embed'); ?>
            </option>
        </select>
        <p class="description">
            <?php esc_html_e('Service used to calculate routes, turn-by-turn directions, and travel modes.', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Engine Fallback markup
     *
     * @since 2.0.0
     */
    public function wgm_engine_fallback_markup()
    {
        ?>
        <label for="_wgm_enable_engine_fallback">
            <input type="checkbox" name="_wgm_enable_engine_fallback" id="_wgm_enable_engine_fallback"
                value="Y" <?php checked(get_option('_wgm_enable_engine_fallback', 'N'), 'Y'); ?>>
            <?php esc_html_e('Automatically fall back to Google Maps if tile or geocoding provider fails', 'gmap-embed'); ?>
        </label>
        <p class="description">
            <?php esc_html_e('Prevents broken maps on the frontend by falling back to Google Maps if third-party tile servers or geocoders experience an outage.', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Custom Tile URL & Attribution markup
     *
     * @since 2.0.0
     */
    public function wgm_custom_tile_markup()
    {
        $tile_url = get_option('_wgm_custom_tile_url', '');
        $attribution = get_option('_wgm_custom_tile_attribution', '');
        ?>
        <div id="wgm_custom_tile_fields">
            <p style="margin-top:0;">
                <label for="_wgm_custom_tile_url"><strong><?php esc_html_e('Tile Server / WMS URL:', 'gmap-embed'); ?></strong></label><br>
                <input type="text" name="_wgm_custom_tile_url" id="_wgm_custom_tile_url"
                    value="<?php echo esc_attr($tile_url); ?>" class="regular-text" style="width: 100%; max-width: 500px;"
                    placeholder="https://{s}.tile.example.com/{z}/{x}/{y}.png">
                <button type="button" class="button button-secondary wgm-test-tile-key" data-provider="custom_tile" style="vertical-align: middle; margin-left: 5px;">
                    <?php esc_html_e('Test Tile / WMS URL', 'gmap-embed'); ?>
                </button>
                <span class="wgm-key-test-status" data-provider="custom_tile" style="margin-left: 8px; font-weight: 600;"></span>
            </p>
            <p>
                <label for="_wgm_custom_tile_attribution"><strong><?php esc_html_e('Map Attribution Text / HTML:', 'gmap-embed'); ?></strong></label><br>
                <input type="text" name="_wgm_custom_tile_attribution" id="_wgm_custom_tile_attribution"
                    value="<?php echo esc_attr($attribution); ?>" class="regular-text" style="width: 100%; max-width: 500px;"
                    placeholder="&copy; OpenStreetMap contributors">
            </p>
            <p class="description">
                <?php esc_html_e('Supports standard XYZ tile URL templates with {z}, {x}, {y} placeholders (e.g. https://tile.openstreetmap.org/{z}/{x}/{y}.png) as well as OGC WMS endpoints (e.g. https://ows.terrestris.de/osm/service?).', 'gmap-embed'); ?>
            </p>
        </div>
        <?php
    }

    /**
     * Stadia Maps Settings markup
     *
     * @since 2.0.0
     */
    public function wgm_stadia_settings_markup()
    {
        $api_key = get_option('_wgm_stadia_api_key', '');
        $style   = get_option('_wgm_stadia_style', 'alidade_smooth');
        $styles  = \WGMSRM\Engines\Leaflet\TileProvider::getStadiaStyles();
        ?>
        <div id="wgm_stadia_settings_fields">
            <p style="margin-top:0;">
                <label for="_wgm_stadia_api_key"><strong><?php esc_html_e('Stadia Maps API Key:', 'gmap-embed'); ?></strong></label><br>
                <input type="text" name="_wgm_stadia_api_key" id="_wgm_stadia_api_key"
                    value="<?php echo esc_attr($api_key); ?>" class="regular-text" style="width: 100%; max-width: 500px;"
                    placeholder="<?php esc_attr_e('Enter your Stadia Maps API Key', 'gmap-embed'); ?>">
                <button type="button" class="button button-secondary wgm-test-tile-key" data-provider="stadia" style="vertical-align: middle; margin-left: 5px;">
                    <?php esc_html_e('Test Key', 'gmap-embed'); ?>
                </button>
                <span class="wgm-key-test-status" data-provider="stadia" style="margin-left: 8px; font-weight: 600;"></span>
            </p>
            <p>
                <label for="_wgm_stadia_style"><strong><?php esc_html_e('Default Stadia Map Style:', 'gmap-embed'); ?></strong></label><br>
                <select name="_wgm_stadia_style" id="_wgm_stadia_style" style="width: 100%; max-width: 500px;">
                    <?php foreach ($styles as $val => $label) : ?>
                        <option value="<?php echo esc_attr($val); ?>" <?php selected($style, $val); ?>>
                            <?php echo esc_html($label); ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </p>
            <p class="description">
                <?php esc_html_e('High-contrast vector and raster tiles. Don\'t have a key? Sign up for free at', 'gmap-embed'); ?>
                <a href="https://client.stadiamaps.com/signup/" target="_blank" rel="noopener">client.stadiamaps.com <i class="fas fa-external-link-alt"></i></a>
            </p>
        </div>
        <?php
    }

    /**
     * MapTiler Settings markup
     *
     * @since 2.0.0
     */
    public function wgm_maptiler_settings_markup()
    {
        $api_key = get_option('_wgm_maptiler_api_key', '');
        $style   = get_option('_wgm_maptiler_style', 'streets-v2');
        $styles  = \WGMSRM\Engines\Leaflet\TileProvider::getMapTilerStyles();
        ?>
        <div id="wgm_maptiler_settings_fields">
            <p style="margin-top:0;">
                <label for="_wgm_maptiler_api_key"><strong><?php esc_html_e('MapTiler API Key:', 'gmap-embed'); ?></strong></label><br>
                <input type="text" name="_wgm_maptiler_api_key" id="_wgm_maptiler_api_key"
                    value="<?php echo esc_attr($api_key); ?>" class="regular-text" style="width: 100%; max-width: 500px;"
                    placeholder="<?php esc_attr_e('Enter your MapTiler API Key', 'gmap-embed'); ?>">
                <button type="button" class="button button-secondary wgm-test-tile-key" data-provider="maptiler" style="vertical-align: middle; margin-left: 5px;">
                    <?php esc_html_e('Test Key', 'gmap-embed'); ?>
                </button>
                <span class="wgm-key-test-status" data-provider="maptiler" style="margin-left: 8px; font-weight: 600;"></span>
            </p>
            <p>
                <label for="_wgm_maptiler_style"><strong><?php esc_html_e('Default MapTiler Map Style:', 'gmap-embed'); ?></strong></label><br>
                <select name="_wgm_maptiler_style" id="_wgm_maptiler_style" style="width: 100%; max-width: 500px;">
                    <?php foreach ($styles as $val => $label) : ?>
                        <option value="<?php echo esc_attr($val); ?>" <?php selected($style, $val); ?>>
                            <?php echo esc_html($label); ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </p>
            <p class="description">
                <?php esc_html_e('Beautiful vector streets, satellite imagery, and hillshading. Get your free API key at', 'gmap-embed'); ?>
                <a href="https://cloud.maptiler.com/account/keys/" target="_blank" rel="noopener">cloud.maptiler.com <i class="fas fa-external-link-alt"></i></a>
            </p>
        </div>
        <?php
    }

    /**
     * Nominatim Cache TTL markup
     *
     * @since 2.0.0
     */
    public function wgm_nominatim_cache_ttl_markup()
    {
        $days = absint(get_option('_wgm_nominatim_cache_ttl', 30));
        ?>
        <div id="wgm_nominatim_cache_fields">
            <input type="number" name="_wgm_nominatim_cache_ttl" id="_wgm_nominatim_cache_ttl"
                value="<?php echo esc_attr($days); ?>" min="1" max="365" style="width: 80px;"> <?php esc_html_e('Days', 'gmap-embed'); ?>
            <p class="description">
				<?php esc_html_e('Queries made to Nominatim are cached in WordPress transients and client localStorage to reduce server load and comply with OSM Acceptable Use Policy.', 'gmap-embed'); ?>
            </p>
        </div>
        <?php
    }

    /**
     * Third-party Provider API Keys markup
     *
     * @since 2.0.0
     */
    public function wgm_provider_api_keys_markup()
    {
        $azure_key        = get_option('_wgm_azure_subscription_key', '');
        $azure_style      = get_option('_wgm_azure_style', 'road');
        $locationiq_key   = get_option('_wgm_locationiq_api_key', '');
        $locationiq_style = get_option('_wgm_locationiq_style', 'streets');
        $ors_key = get_option('_wgm_openrouteservice_api_key', '');
        ?>
        <div id="wgm_azure_key_field">
            <p style="margin-top:0;">
                <label for="_wgm_azure_subscription_key"><strong><?php esc_html_e('Microsoft Azure Maps Subscription Key:', 'gmap-embed'); ?></strong></label><br>
                <input type="text" name="_wgm_azure_subscription_key" id="_wgm_azure_subscription_key"
                    value="<?php echo esc_attr($azure_key); ?>" class="regular-text" style="width: 100%; max-width: 500px;" placeholder="<?php esc_attr_e('Enter Azure Maps Primary or Secondary Key', 'gmap-embed'); ?>">
            </p>
            <p id="wgm_azure_style_wrap" style="margin-top: 10px;">
                <label for="_wgm_azure_style"><strong><?php esc_html_e('Default Azure Maps Style:', 'gmap-embed'); ?></strong></label><br>
                <select name="_wgm_azure_style" id="_wgm_azure_style" style="width: 100%; max-width: 500px;">
                    <?php foreach (\WGMSRM\Engines\Azure\AzureEngine::getAzureStyles() as $azKey => $azLabel) : ?>
                        <option value="<?php echo esc_attr($azKey); ?>" <?php selected($azure_style, $azKey); ?>>
                            <?php echo esc_html($azLabel); ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </p>
            <p style="margin-top: 10px;">
                <button type="button" class="button button-secondary wgm-test-tile-key" data-provider="azure">
                    <span class="dashicons dashicons-admin-network" style="margin-top: 4px;"></span>
                    <?php esc_html_e('Test Subscription Key', 'gmap-embed'); ?>
                </button>
                <span class="wgm-key-test-status" data-provider="azure" style="margin-left: 10px; font-weight: 500;"></span>
            </p>
            <p class="description">
                <?php esc_html_e('Required if Microsoft Azure Maps is chosen as the Map Engine, Address Provider, or Directions Provider. A single Azure subscription key powers vector tiles, enterprise search, and turn-by-turn routing.', 'gmap-embed'); ?>
                <a href="https://portal.azure.com/#create/Microsoft.AzureMaps" target="_blank" rel="noopener">
                    <?php esc_html_e('Create or retrieve Azure Maps Subscription Key in Azure Portal', 'gmap-embed'); ?> &rarr;
                </a>
            </p>
        </div>
        <div id="wgm_locationiq_key_field" style="margin-top: 15px;">
            <p style="margin-top:0;">
                <label for="_wgm_locationiq_api_key"><strong><?php esc_html_e('LocationIQ API Access Token:', 'gmap-embed'); ?></strong></label><br>
                <input type="text" name="_wgm_locationiq_api_key" id="_wgm_locationiq_api_key"
                    value="<?php echo esc_attr($locationiq_key); ?>" class="regular-text" style="width: 100%; max-width: 500px;" placeholder="pk.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx">
            </p>
            <p id="wgm_locationiq_style_wrap" style="margin-top: 10px;">
                <label for="_wgm_locationiq_style"><strong><?php esc_html_e('Default LocationIQ Map Style:', 'gmap-embed'); ?></strong></label><br>
                <select name="_wgm_locationiq_style" id="_wgm_locationiq_style" style="width: 100%; max-width: 500px;">
                    <?php foreach (\WGMSRM\Engines\Leaflet\TileProvider::getLocationIQStyles() as $sKey => $sLabel) : ?>
                        <option value="<?php echo esc_attr($sKey); ?>" <?php selected($locationiq_style, $sKey); ?>>
                            <?php echo esc_html($sLabel); ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </p>
            <p style="margin-top: 10px;">
                <button type="button" class="button button-secondary wgm-test-tile-key" data-provider="locationiq">
                    <span class="dashicons dashicons-admin-network" style="margin-top: 4px;"></span>
                    <?php esc_html_e('Test Access Token', 'gmap-embed'); ?>
                </button>
                <span class="wgm-key-test-status" data-provider="locationiq" style="margin-left: 10px; font-weight: 500;"></span>
            </p>
            <p class="description">
                <?php esc_html_e('Required if LocationIQ is chosen as the Map Engine, Address Provider, or Directions Provider. A single token powers all three services with 5,000 free daily requests.', 'gmap-embed'); ?>
                <a href="https://locationiq.com/sandbox" target="_blank" rel="noopener">
                    <?php esc_html_e('Get a free LocationIQ access token here', 'gmap-embed'); ?> &rarr;
                </a>
            </p>
        </div>
        <div id="wgm_ors_key_field" style="margin-top: 15px;">
            <p>
                <label for="_wgm_openrouteservice_api_key"><strong><?php esc_html_e('OpenRouteService API Key:', 'gmap-embed'); ?></strong></label><br>
                <input type="text" name="_wgm_openrouteservice_api_key" id="_wgm_openrouteservice_api_key"
                    value="<?php echo esc_attr($ors_key); ?>" class="regular-text" style="width: 100%; max-width: 500px;">
            </p>
            <p class="description">
                <?php esc_html_e('Required only if OpenRouteService is chosen as the Directions Provider.', 'gmap-embed'); ?>
            </p>
        </div>
        <div id="wgm_osrm_endpoint_field" style="margin-top: 15px;">
            <p>
                <label for="_wgm_osrm_endpoint"><strong><?php esc_html_e('OSRM Server Endpoint URL:', 'gmap-embed'); ?></strong></label><br>
                <input type="text" name="_wgm_osrm_endpoint" id="_wgm_osrm_endpoint"
                    value="<?php echo esc_url(get_option('_wgm_osrm_endpoint', 'https://router.project-osrm.org')); ?>" class="regular-text" style="width: 100%; max-width: 500px;" placeholder="https://router.project-osrm.org">
            </p>
            <p class="description">
                <?php esc_html_e('OSRM routing server URL. Defaults to public demo server (https://router.project-osrm.org). You can replace this with your own self-hosted OSRM server.', 'gmap-embed'); ?>
            </p>
        </div>
        <?php
    }

    /**
     * Minimum Role for Map Edit
     *
     * @since 1.9.0
     */
    public function _wgm_minimum_role_for_map_edit()
    {
        ?>
        <select id="_wgm_minimum_role_for_map_edit" name="_wgm_minimum_role_for_map_edit">
            <option value="manage_options" <?php selected(get_option('_wgm_minimum_role_for_map_edit'), 'manage_options'); ?>>
                <?php esc_html_e('Administrator', 'gmap-embed'); ?>
            </option>
            <option value="edit_pages" <?php selected(get_option('_wgm_minimum_role_for_map_edit'), 'edit_pages'); ?>>
                <?php esc_html_e('Editor', 'gmap-embed'); ?>
            </option>
            <option value="publish_posts" <?php selected(get_option('_wgm_minimum_role_for_map_edit'), 'publish_posts'); ?>>
                <?php esc_html_e('Author', 'gmap-embed'); ?>
            </option>
            <option value="edit_posts" <?php selected(get_option('_wgm_minimum_role_for_map_edit'), 'edit_posts'); ?>>
                <?php esc_html_e('Contributor', 'gmap-embed'); ?>
            </option>
            <option value="read" <?php selected(get_option('_wgm_minimum_role_for_map_edit'), 'read'); ?>>
                <?php esc_html_e('Subscriber', 'gmap-embed'); ?>
            </option>
        </select>
        <?php
    }

    /**
     * Prevent API load by other plugin or theme markup
     *
     * @since 1.7.5
     */
    public function wgm_prevent_api_load_markup()
    {
        ?>
        <input type="checkbox" name="_wgm_prevent_other_plugin_theme_api_load" id="_wgm_prevent_other_plugin_theme_api_load"
            value="Y" <?php checked(get_option('_wgm_prevent_other_plugin_theme_api_load'), 'Y'); ?>>
        <?php esc_html_e('Check this option if your want to prevent other plugin or theme loading map api, in case of you are getting api key error, included multiple api key error.', 'gmap-embed'); ?>
        <br />
        <?php
    }

    /**
     * General Map Settings under General Settings
     *
     * @since 1.7.5
     */
    public function wgm_general_map_settings_markup()
    {
        ?>
        <input type="checkbox" name="_wgm_disable_full_screen_control" id="_wgm_disable_full_screen_control" value="Y" <?php checked(get_option('_wgm_disable_full_screen_control'), 'Y'); ?>>
        <?php esc_html_e('Disable Full Screen Control', 'gmap-embed'); ?>
        <br />
        <input type="checkbox" name="_wgm_disable_street_view" id="_wgm_disable_street_view" value="Y" <?php checked(get_option('_wgm_disable_street_view'), 'Y'); ?>> <?php esc_html_e('Disable StreetView', 'gmap-embed'); ?> <span style="color:#64748b;font-size:12px;">(<?php esc_html_e('Google Maps only', 'gmap-embed'); ?>)</span>
        <br />
        <input type="checkbox" name="_wgm_disable_zoom_control" id="_wgm_disable_zoom_control" value="Y" <?php checked(get_option('_wgm_disable_zoom_control'), 'Y'); ?>>
        <?php esc_html_e('Disable Zoom Controls', 'gmap-embed'); ?>
        <br />
        <input type="checkbox" name="_wgm_disable_pan_control" id="_wgm_disable_pan_control" value="Y" <?php checked(get_option('_wgm_disable_pan_control'), 'Y'); ?>> <?php esc_html_e('Disable Pan Controls', 'gmap-embed'); ?>
        <br />
        <input type="checkbox" name="_wgm_disable_map_type_control" id="_wgm_disable_map_type_control" value="Y" <?php checked(get_option('_wgm_disable_map_type_control'), 'Y'); ?>>
        <?php esc_html_e('Disable Map Type Controls', 'gmap-embed'); ?> <span style="color:#64748b;font-size:12px;">(<?php esc_html_e('Google Maps only', 'gmap-embed'); ?>)</span>
        <br />
        <input type="checkbox" name="_wgm_disable_mouse_wheel_zoom" id="_wgm_disable_mouse_wheel_zoom" value="Y" <?php checked(get_option('_wgm_disable_mouse_wheel_zoom'), 'Y'); ?>>
        <?php esc_html_e('Disable Mouse Wheel Zoom', 'gmap-embed'); ?>
        <br />
        <input type="checkbox" name="_wgm_disable_mouse_dragging" id="_wgm_disable_mouse_dragging" value="Y" <?php checked(get_option('_wgm_disable_mouse_dragging'), 'Y'); ?>>
        <?php esc_html_e('Disable Mouse Dragging', 'gmap-embed'); ?>
        <br />
        <input type="checkbox" name="_wgm_disable_mouse_double_click_zooming" id="_wgm_disable_mouse_double_click_zooming"
            value="Y" <?php checked(get_option('_wgm_disable_mouse_double_click_zooming'), 'Y'); ?>>
        <?php esc_html_e('Disable Mouse Double Click Zooming', 'gmap-embed'); ?>
        <br />
        <?php if (_wgm_is_premium()) { ?>
            <input type="checkbox" name="_wgm_enable_direction_form_auto_complete" id="_wgm_enable_direction_form_auto_complete"
                value="Y" <?php checked(get_option('_wgm_enable_direction_form_auto_complete'), 'Y'); ?>>
            <?php esc_html_e('Enable direction From/To Auto Complete', 'gmap-embed'); ?>
            <br />
            <?php
        }
    }

    /**
     * Language selection part markup
     */
    public function gmap_embed_s_map_language_markup()
    {
        ?>
        <select id="srm_gmap_lng" name="srm_gmap_lng" class="regular-text" style="width: 100%;max-width:100%;">
            <?php
            $wpgmap_languages = gmap_embed_get_languages();
            if (count($wpgmap_languages) > 0) {
                foreach ($wpgmap_languages as $lng_key => $language) {
                    $selected = (get_option('srm_gmap_lng', 'en') == $lng_key) ? 'selected' : '';
                    echo "<option value='" . esc_attr($lng_key) . "' " . esc_attr($selected) . '>' . esc_html($language) . '</option>';
                }
            }
            ?>
        </select>
        <p class="description" id="tagline-description" style="font-style: italic;">
            <?php esc_html_e('Chose your desired map language', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Region selection part markup
     */
    public function gmap_embed_s_map_region_markup()
    {
        ?>
        <select id="region" name="srm_gmap_region" class="regular-text" style="width: 100%;max-width: 100%;">
            <?php
            $wpgmap_regions = gmap_embed_get_regions();
            if (count($wpgmap_regions) > 0) {
                foreach ($wpgmap_regions as $region_key => $region) {
                    $selected = (get_option('srm_gmap_region', 'US') == $region_key) ? 'selected' : '';
                    echo "<option value='" . esc_attr($region_key) . "' " . esc_attr($selected) . '>' . esc_html($region) . '</option>';
                }
            }
            ?>

        </select>
        <p class="description" id="tagline-description" style="font-style: italic;">
            <?php esc_html_e('Chose your regional area', 'gmap-embed'); ?>
        </p>
        <?php
    }

    /**
     * Settings section, fields register
     */
    public function gmapsrm_settings()
    {
        // Language settings section and fields
        add_settings_section(
            'gmap_embed_language_settings_section',
            __('Map Language and Regional Settings<hr/>', 'gmap-embed'),
            array($this, 'gmap_embed_settings_section_callback'),
            'gmap-embed-settings-page-ls'
        );

        add_settings_field(
            'srm_gmap_lng',
            __('Map Language:', 'gmap-embed'),
            array($this, 'gmap_embed_s_map_language_markup'),
            'gmap-embed-settings-page-ls',
            'gmap_embed_language_settings_section'
        );

        add_settings_field(
            'srm_gmap_region',
            __('Map Region:', 'gmap-embed'),
            array($this, 'gmap_embed_s_map_region_markup'),
            'gmap-embed-settings-page-ls',
            'gmap_embed_language_settings_section'
        );

        // Custom Scripts section and fields
        add_settings_section(
            'gmap_embed_custom_scripts_section',
            __('Custom Scripts<hr/>', 'gmap-embed'),
            array($this, 'gmap_embed_settings_section_callback'),
            'gmap-embed-settings-page-cs'
        );

        add_settings_field(
            'wpgmap_s_custom_css',
            __('Custom CSS:', 'gmap-embed'),
            array($this, 'gmap_embed_s_custom_css_markup'),
            'gmap-embed-settings-page-cs',
            'gmap_embed_custom_scripts_section'
        );

        add_settings_field(
            'wpgmap_s_custom_js',
            __('Custom JS:', 'gmap-embed'),
            array($this, 'wpgmap_s_custom_js_markup'),
            'gmap-embed-settings-page-cs',
            'gmap_embed_custom_scripts_section'
        );

        /**
         * General map settings section and fields
         *
         * @since 1.7.5
         */
        add_settings_section(
            'gmap_embed_general_map_settings_section',
            null, // Use null instead of empty string for no title
            array($this, 'gmap_embed_settings_section_callback'),
            'gmap-embed-general-settings'
        );

        // General map settings related all fields are included
        add_settings_field(
            'wpgm_disable_full_screen_control',
            __('Map Control Options:', 'gmap-embed'),
            array($this, 'wgm_general_map_settings_markup'),
            'gmap-embed-general-settings',
            'gmap_embed_general_map_settings_section'
        );

        /**
         * Map Engine & Service Providers Section
         *
         * @since 2.0.0
         */
        add_settings_section(
            'wgm_engine_settings_section',
            __('Map Engine & Service Providers', 'gmap-embed'),
            array($this, 'gmap_embed_settings_section_callback'),
            'wgm_advance_settings-page'
        );

        add_settings_field(
            '_wgm_map_engine',
            __('Map Engine:', 'gmap-embed'),
            array($this, 'wgm_map_engine_markup'),
            'wgm_advance_settings-page',
            'wgm_engine_settings_section'
        );

        add_settings_field(
            '_wgm_address_provider',
            __('Address & Geocoding Provider:', 'gmap-embed'),
            array($this, 'wgm_address_provider_markup'),
            'wgm_advance_settings-page',
            'wgm_engine_settings_section'
        );

        add_settings_field(
            '_wgm_directions_provider',
            __('Directions & Routing Provider:', 'gmap-embed'),
            array($this, 'wgm_directions_provider_markup'),
            'wgm_advance_settings-page',
            'wgm_engine_settings_section'
        );

        add_settings_field(
            '_wgm_enable_engine_fallback',
            __('Engine Fallback:', 'gmap-embed'),
            array($this, 'wgm_engine_fallback_markup'),
            'wgm_advance_settings-page',
            'wgm_engine_settings_section'
        );

        add_settings_field(
            '_wgm_custom_tile_url',
            __('Custom Tile Server:', 'gmap-embed'),
            array($this, 'wgm_custom_tile_markup'),
            'wgm_advance_settings-page',
            'wgm_engine_settings_section'
        );

        add_settings_field(
            '_wgm_stadia_settings',
            __('Stadia Maps Settings:', 'gmap-embed'),
            array($this, 'wgm_stadia_settings_markup'),
            'wgm_advance_settings-page',
            'wgm_engine_settings_section'
        );

        add_settings_field(
            '_wgm_maptiler_settings',
            __('MapTiler Settings:', 'gmap-embed'),
            array($this, 'wgm_maptiler_settings_markup'),
            'wgm_advance_settings-page',
            'wgm_engine_settings_section'
        );

        add_settings_field(
            '_wgm_nominatim_cache_ttl',
            __('Nominatim Query Cache:', 'gmap-embed'),
            array($this, 'wgm_nominatim_cache_ttl_markup'),
            'wgm_advance_settings-page',
            'wgm_engine_settings_section'
        );

        add_settings_field(
            '_wgm_provider_api_keys',
            __('Provider API Keys:', 'gmap-embed'),
            array($this, 'wgm_provider_api_keys_markup'),
            'wgm_advance_settings-page',
            'wgm_engine_settings_section'
        );

        /**
         * Advance settings section and fields
         *
         * @since 1.7.5
         */
        add_settings_section(
            'wgm_advance_settings_section',
            __('Other Advanced Settings', 'gmap-embed'),
            array($this, 'gmap_embed_settings_section_callback'),
            'wgm_advance_settings-page'
        );

        add_settings_field(
            '_wgm_load_map_api_condition',
            __('Load Map API:', 'gmap-embed'),
            array($this, 'wgm_load_api_condition_markup'),
            'wgm_advance_settings-page',
            'wgm_advance_settings_section'
        );

        add_settings_field(
            '_wgm_prevent_other_plugin_theme_api_load',
            __('Prevent Map API loading for other plugin and themes:', 'gmap-embed'),
            array($this, 'wgm_prevent_api_load_markup'),
            'wgm_advance_settings-page',
            'wgm_advance_settings_section'
        );

        add_settings_field(
            '_wgm_distance_unit',
            __('Distance Unit:', 'gmap-embed'),
            array($this, 'wgm_distance_unit'),
            'wgm_advance_settings-page',
            'wgm_advance_settings_section'
        );

        add_settings_field(
            '_wgm_minimum_role_for_map_edit',
            __('Minimum Role for Map Editor:', 'gmap-embed'),
            array($this, '_wgm_minimum_role_for_map_edit'),
            'wgm_advance_settings-page',
            'wgm_advance_settings_section'
        );

        // Marker Settings section and fields
        add_settings_section(
            'wgm_marker_settings_section',
            null, // Use null instead of empty string for no title
            array($this, 'gmap_embed_settings_section_callback'),
            'wgm_marker_settings-page'
        );

        add_settings_field(
            'wgm_category_selection_logic',
            __('Category Selection Logic:', 'gmap-embed'),
            array($this, 'wgm_category_selection_logic_markup'),
            'wgm_marker_settings-page',
            'wgm_marker_settings_section'
        );

        register_setting(
            'wpgmap_general_settings',
            'srm_gmap_lng',
            array(
                'sanitize_callback' => array($this, 'wgm_sanitize_gmap_language')
            )
        );
        register_setting('wpgmap_general_settings', 'srm_gmap_region', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wpgmap_general_settings', 'wpgmap_s_custom_css', array(
            'sanitize_callback' => 'wp_strip_all_tags'
        ));
        register_setting('wpgmap_general_settings', 'wpgmap_s_custom_js', array(
            'sanitize_callback' => 'wp_strip_all_tags'
        ));
        /**
         * Map General Settings
         *
         * @since 1.7.5
         */
        register_setting('wpgmap_general_settings', '_wgm_disable_full_screen_control', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wpgmap_general_settings', '_wgm_disable_street_view', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wpgmap_general_settings', '_wgm_disable_zoom_control', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wpgmap_general_settings', '_wgm_disable_pan_control', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wpgmap_general_settings', '_wgm_disable_map_type_control', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wpgmap_general_settings', '_wgm_disable_mouse_wheel_zoom', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wpgmap_general_settings', '_wgm_disable_mouse_dragging', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wpgmap_general_settings', '_wgm_disable_mouse_double_click_zooming', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wpgmap_general_settings', '_wgm_enable_direction_form_auto_complete', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        /**
         * Advance Settings
         *
         * @since 1.7.5
         */
        register_setting('wgm_advance_settings', '_wgm_load_map_api_condition', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wgm_advance_settings', '_wgm_prevent_other_plugin_theme_api_load', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wgm_advance_settings', '_wgm_distance_unit', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wgm_advance_settings', '_wgm_minimum_role_for_map_edit', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));

        /**
         * Marker Settings
         *
         * @since 1.2
         */
        register_setting('wgm_marker_settings', 'wgm_category_selection_logic', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));

        /**
         * Multi-Engine & Provider Settings
         *
         * @since 2.0.0
         */
        register_setting('wgm_advance_settings', '_wgm_map_engine', array(
            'sanitize_callback' => function ($val) {
                $allowed = array('google_maps', 'leaflet_openfreemap', 'leaflet_osm', 'leaflet_stadia', 'leaflet_maptiler', 'leaflet_locationiq', 'azure_maps', 'custom_tile');
                $val = sanitize_text_field($val);
                return in_array($val, $allowed, true) ? $val : 'google_maps';
            }
        ));
        register_setting('wgm_advance_settings', '_wgm_azure_subscription_key', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wgm_advance_settings', '_wgm_azure_style', array(
            'sanitize_callback' => function ($val) {
                $allowed = array_keys(\WGMSRM\Engines\Azure\AzureEngine::getAzureStyles());
                $val = sanitize_text_field($val);
                return in_array($val, $allowed, true) ? $val : 'road';
            }
        ));
        register_setting('wgm_advance_settings', '_wgm_stadia_api_key', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wgm_advance_settings', '_wgm_stadia_style', array(
            'sanitize_callback' => function ($val) {
                $allowed = array_keys(\WGMSRM\Engines\Leaflet\TileProvider::getStadiaStyles());
                $val = sanitize_text_field($val);
                return in_array($val, $allowed, true) ? $val : 'alidade_smooth';
            }
        ));
        register_setting('wgm_advance_settings', '_wgm_maptiler_api_key', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wgm_advance_settings', '_wgm_maptiler_style', array(
            'sanitize_callback' => function ($val) {
                $allowed = array_keys(\WGMSRM\Engines\Leaflet\TileProvider::getMapTilerStyles());
                $val = sanitize_text_field($val);
                return in_array($val, $allowed, true) ? $val : 'streets-v2';
            }
        ));
        register_setting('wgm_advance_settings', '_wgm_locationiq_style', array(
            'sanitize_callback' => function ($val) {
                $allowed = array_keys(\WGMSRM\Engines\Leaflet\TileProvider::getLocationIQStyles());
                $val = sanitize_text_field($val);
                return in_array($val, $allowed, true) ? $val : 'streets';
            }
        ));
        register_setting('wgm_advance_settings', '_wgm_address_provider', array(
            'sanitize_callback' => function ($val) {
                $allowed = array('google', 'nominatim', 'locationiq', 'azure');
                $val = sanitize_text_field($val);
                return in_array($val, $allowed, true) ? $val : 'google';
            }
        ));
        register_setting('wgm_advance_settings', '_wgm_directions_provider', array(
            'sanitize_callback' => function ($val) {
                $allowed = array('google', 'openrouteservice', 'osrm', 'locationiq', 'azure');
                $val = sanitize_text_field($val);
                return in_array($val, $allowed, true) ? $val : 'google';
            }
        ));
        register_setting('wgm_advance_settings', '_wgm_custom_tile_url', array(
            'sanitize_callback' => [\WGMSRM\Classes\Config::class, 'sanitizeCustomTileUrl']
        ));
        register_setting('wgm_advance_settings', '_wgm_custom_tile_attribution', array(
            'sanitize_callback' => 'wp_kses_post'
        ));
        register_setting('wgm_advance_settings', '_wgm_locationiq_api_key', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wgm_advance_settings', '_wgm_openrouteservice_api_key', array(
            'sanitize_callback' => 'sanitize_text_field'
        ));
        register_setting('wgm_advance_settings', '_wgm_osrm_endpoint', array(
            'sanitize_callback' => 'esc_url_raw'
        ));
        register_setting('wgm_advance_settings', '_wgm_route_cache_ttl', array(
            'sanitize_callback' => function ($val) {
                $days = absint($val);
                return ($days >= 1 && $days <= 365) ? $days : 7;
            }
        ));
        register_setting('wgm_advance_settings', '_wgm_enable_engine_fallback', array(
            'sanitize_callback' => function ($val) {
                return $val === 'Y' ? 'Y' : 'N';
            }
        ));
        register_setting('wgm_advance_settings', '_wgm_nominatim_cache_ttl', array(
            'sanitize_callback' => function ($val) {
                $days = absint($val);
                return ($days >= 1 && $days <= 365) ? $days : 30;
            }
        ));
    }

    /**
     * Save API Key from settings page
     * @since 1.9.1
     */
    public function wgm_save_api_key()
    {
        check_admin_referer('wgm_settings_api_key_update', '_wp_nonce');

		if (!current_user_can('manage_options')) {
			wp_die(esc_html__('You do not have permission to update settings.', 'gmap-embed'));
		}

        $api_key = isset($_POST['wpgmapembed_key']) ? sanitize_text_field(wp_unslash($_POST['wpgmapembed_key'])) : '';
        if ($api_key !== '') {
            update_option('wpgmap_api_key', $api_key, 'yes');
        }

        $settings_nonce = wp_create_nonce('wgm_settings');
        wp_safe_redirect(add_query_arg(['page' => 'wpgmapembed-settings', 'message' => 3, 'wgm_settings_nonce' => $settings_nonce], admin_url('admin.php')));
        exit;
    }

    /**
     * Save and validate License Key from settings page
     * @since 1.9.1
     */
    public function wgm_save_license()
    {
        check_admin_referer('wgm_settings_lc_key_update', '_wp_nonce');

		if (!current_user_can('manage_options')) {
			wp_die(esc_html__('You do not have permission to update settings.', 'gmap-embed'));
		}

        $license = isset($_POST['wpgmapembed_license']) ? sanitize_text_field(wp_unslash($_POST['wpgmapembed_license'])) : '';
        $api_base_url = 'https://wpgooglemap.com';

        $msg_code = 5; // Default error

        if ($license !== '') {
            $remote_ip = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '';
            $remote_host = isset($_SERVER['HTTP_HOST']) ? sanitize_text_field(wp_unslash($_SERVER['HTTP_HOST'])) : '';

            $request_url = esc_url_raw($api_base_url . '/paypal/api.php?key=' . rawurlencode($license) . '&ip=' . rawurlencode($remote_ip) . '&host=' . rawurlencode($remote_host));
            $response = wp_remote_get($request_url);
            $code = wp_remote_retrieve_response_code($response);
            $body = wp_remote_retrieve_body($response);
            $data = json_decode($body);

            // Hardening: Robust validation of remote response
            $is_valid = (
                $code === 200 &&
                $data &&
                is_object($data) &&
                isset($data->status) &&
                $data->status === true
            );

            if ($is_valid) {
                update_option('wpgmapembed_license', $license, 'yes');
                update_option('_wgm_is_p_v', 'Y');
                $msg_code = 4; // Success
            } else {
                $msg_code = 5; // Error
            }
        } else {
            $msg_code = 6; // Empty
        }

        $settings_nonce = wp_create_nonce('wgm_settings');
        wp_safe_redirect(add_query_arg(['page' => 'wpgmapembed-settings', 'message' => $msg_code, 'wgm_settings_nonce' => $settings_nonce], admin_url('admin.php')));
        exit;
    }

    /**
     * AJAX handler to test Stadia or MapTiler API Key.
     *
     * @since 2.0.0
     */
    public function wgm_ajax_test_tile_key()
    {
        check_ajax_referer('wgm_test_tile_key', '_wpnonce');

        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => esc_html__('Unauthorized', 'gmap-embed')], 403);
        }

        $provider = isset($_POST['provider']) ? sanitize_text_field(wp_unslash($_POST['provider'])) : '';
        // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Sanitized immediately below via Config::sanitizeCustomTileUrl() or sanitize_text_field().
        $raw_input = isset($_POST['api_key']) ? trim(wp_unslash($_POST['api_key'])) : '';

        if (empty($raw_input)) {
            $empty_msg = ($provider === 'custom_tile') 
                ? esc_html__('Please enter a Tile or WMS URL first.', 'gmap-embed')
                : esc_html__('Please enter an API key first.', 'gmap-embed');
            wp_send_json_error(['message' => $empty_msg]);
        }

        $api_key = ($provider === 'custom_tile') ? $raw_input : sanitize_text_field($raw_input);

        if ($provider === 'stadia') {
            $test_url = "https://tiles.stadiamaps.com/tiles/alidade_smooth/0/0/0.png?api_key=" . rawurlencode($api_key);
        } elseif ($provider === 'maptiler') {
            $test_url = "https://api.maptiler.com/maps/streets-v2/0/0/0.png?key=" . rawurlencode($api_key);
        } elseif ($provider === 'locationiq') {
            $test_url = "https://us1.locationiq.com/v1/balance?key=" . rawurlencode($api_key);
        } elseif ($provider === 'azure') {
            $test_url = "https://atlas.microsoft.com/search/address/json?api-version=1.0&query=test&subscription-key=" . rawurlencode($api_key);
        } elseif ($provider === 'custom_tile') {
            $clean_input = \WGMSRM\Classes\Config::sanitizeCustomTileUrl($raw_input);
            if (\WGMSRM\Engines\Leaflet\TileProvider::isWms($clean_input)) {
                $clean_url = rtrim($clean_input, '?&');
                $sep = (strpos($clean_url, '?') !== false) ? '&' : '?';
                $parsed = wp_parse_url($clean_url);
                $query_layers = 'OSM-WMS';
                if (!empty($parsed['query'])) {
                    parse_str($parsed['query'], $query_params);
                    if (!empty($query_params['layers'])) {
                        $query_layers = $query_params['layers'];
                    } elseif (!empty($query_params['LAYERS'])) {
                        $query_layers = $query_params['LAYERS'];
                    }
                }
                $test_url = $clean_url . $sep . 'service=WMS&request=GetMap&layers=' . urlencode($query_layers) . '&styles=&format=image/png&transparent=true&version=1.1.1&width=256&height=256&srs=EPSG:3857&bbox=-20037508.34,-20037508.34,20037508.34,20037508.34';
            } else {
                $test_url = str_replace(
                    ['{z}', '{x}', '{y}', '{s}', '{r}'],
                    ['0', '0', '0', 'a', ''],
                    $clean_input
                );
            }
        } else {
            wp_send_json_error(['message' => esc_html__('Unknown tile provider.', 'gmap-embed')]);
        }

        $args = [
            'timeout'    => 8,
            'user-agent' => 'WP-Google-Map-Plugin',
            'headers'    => [
                'Referer' => home_url(),
            ],
        ];

        $response = wp_safe_remote_get($test_url, $args);
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => esc_html($response->get_error_message())]);
        }

        $code        = wp_remote_retrieve_response_code($response);
        $body        = wp_remote_retrieve_body($response);
        $body_detail = '';

        if (!empty($body)) {
            $json = json_decode($body, true);
            if (is_array($json)) {
                if (!empty($json['error']) && is_string($json['error'])) {
                    $body_detail = $json['error'];
                } elseif (!empty($json['error']['message']) && is_string($json['error']['message'])) {
                    $body_detail = $json['error']['message'];
                } elseif (!empty($json['message']) && is_string($json['message'])) {
                    $body_detail = $json['message'];
                }
            }
        }

        if ($code === 200) {
            $success_msg = ($provider === 'custom_tile')
                ? esc_html__('✓ Tile / WMS server is reachable and active!', 'gmap-embed')
                : esc_html__('✓ API Key is valid and active!', 'gmap-embed');
            wp_send_json_success(['message' => $success_msg]);
        } elseif ($code === 401) {
            $msg = esc_html__('✗ Invalid API Key (HTTP 401). Please check that you copied the key correctly.', 'gmap-embed');
            if (!empty($body_detail)) {
                $msg .= ' (' . esc_html($body_detail) . ')';
            }
            wp_send_json_error(['message' => $msg]);
        } elseif ($code === 403) {
            if ($provider === 'locationiq') {
                $msg = esc_html__('✗ Access Restricted (HTTP 403). Your key is valid, but restricted by Domain (HTTP Referrer) or IP settings in your LocationIQ dashboard. Please check your token settings at my.locationiq.com.', 'gmap-embed');
            } else {
                $msg = esc_html__('✗ Access Forbidden (HTTP 403). Your API key may have domain, IP, or service restrictions.', 'gmap-embed');
            }
            if (!empty($body_detail)) {
                $msg .= ' (' . esc_html($body_detail) . ')';
            }
            wp_send_json_error(['message' => $msg]);
        } elseif ($code === 429) {
            wp_send_json_error(['message' => esc_html__('✗ Rate Limit Exceeded (HTTP 429). The request quota for this key has been reached.', 'gmap-embed')]);
        } else {
            /* translators: %d: HTTP response status code */
            $msg = sprintf(esc_html__('Server returned HTTP %d', 'gmap-embed'), $code);
            if (!empty($body_detail)) {
                $msg .= ' (' . esc_html($body_detail) . ')';
            }
            wp_send_json_error(['message' => $msg]);
        }
    }
}

<?php
if (!defined('ABSPATH')) {
    exit;
}

// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedVariableFound -- Template-scoped local variable.
$wgm_wizard_engine = (string) get_option('_wgm_map_engine', 'leaflet_openfreemap');
if ($wgm_wizard_engine === 'leaflet_osm') {
    // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedVariableFound
    $wgm_wizard_engine = 'leaflet_openfreemap';
}
// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedVariableFound
$wgm_wizard_supported = array(
    'leaflet_openfreemap',
    'google_maps',
    'leaflet_stadia',
    'leaflet_maptiler',
    'leaflet_locationiq',
    'azure_maps',
);
if (!in_array($wgm_wizard_engine, $wgm_wizard_supported, true)) {
    // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedVariableFound
    $wgm_wizard_engine = 'leaflet_openfreemap';
}
?>
<div class="wgm_setup_wizard_container">
    <div class="wgm_setup_wizard_wrap">

        <div class="wgm_setup_wizard_header">
            <img class="wgm_logo"
                src="<?php echo esc_url(plugins_url('../assets/images/gmap_embed_logo.jpg', __FILE__)); ?>"
                alt="<?php esc_attr_e('Easy Map Builder Logo', 'gmap-embed'); ?>" />
            <span class="wgm_plugin_name"><?php esc_html_e('Quick Setup Wizard', 'gmap-embed'); ?></span>
        </div>

        <ul class="wgm_setup_wizard_steps wgm_three" data-step="0">
            <li class="wgm_step wgm_step_engine">
                <div class="wgm_icon">
                    <i class="fas fa-map-marked-alt"></i>
                </div>
                <div class="wgm_step_name"><?php esc_html_e('CHOOSE MAP ENGINE', 'gmap-embed'); ?></div>
            </li>
            <li class="wgm_step wgm_step_apikey" style="display: none;">
                <div class="wgm_icon">
                    <i class="fas fa-key"></i>
                </div>
                <div class="wgm_step_name"><?php esc_html_e('CREATE API KEY', 'gmap-embed'); ?></div>
            </li>
            <li class="wgm_step wgm_step_lang">
                <div class="wgm_icon">
                    <i class="fas fa-language"></i>
                </div>
                <div class="wgm_step_name"><?php esc_html_e('MAP LANGUAGE & REGION', 'gmap-embed'); ?></div>
            </li>
        </ul>

        <div class="wgm_setup_body">
            <form class="wgm_setup_wizard_form" method="post" action="#">
                <!-- Choose Map Engine -->
                <div id="wpgmap_engine_selection" class="wgm_setup_content wgm_box" style="display: block;">
                    <div class="wgm_row">
                        <div class="wgm-col-full">
                            <span class="wgm_heading"><?php esc_html_e('Choose Your Default Map Engine', 'gmap-embed'); ?></span>
                            <p class="wgm_text_center" style="margin-top: 15px; margin-bottom: 25px;">
                                <?php esc_html_e('Select the provider that best fits your website. You can change this anytime from plugin settings.', 'gmap-embed'); ?>
                            </p>
                        </div>

                        <div class="wgm_engine_cards_wrap">
                            <!-- Option 1: Leaflet / OpenFreeMap (Recommended) -->
                            <div class="wgm_engine_card<?php echo $wgm_wizard_engine === 'leaflet_openfreemap' ? ' active' : ''; ?>" data-engine="leaflet_openfreemap">
                                <div class="wgm_engine_card_badge wgm_badge_free">
                                    <i class="fas fa-check-circle"></i> <?php esc_html_e('Recommended • 100% Free', 'gmap-embed'); ?>
                                </div>
                                <div class="wgm_engine_card_header">
                                    <div class="wgm_engine_card_icon">
                                        <i class="fas fa-globe-americas" style="color: #27ae60; font-size: 28px;"></i>
                                    </div>
                                    <div class="wgm_engine_card_title">
                                        <h3><?php esc_html_e('OpenStreetMap & Leaflet', 'gmap-embed'); ?></h3>
                                        <span class="wgm_engine_card_subtitle"><?php esc_html_e('Zero API Key • No Billing • Instant Setup', 'gmap-embed'); ?></span>
                                    </div>
                                </div>
                                <div class="wgm_engine_card_body">
                                    <p><?php esc_html_e('High-speed, free raster map tiles powered by OpenStreetMap. Create maps immediately without entering credit card details or API keys.', 'gmap-embed'); ?></p>
                                    <ul class="wgm_engine_feature_list">
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('No Google Cloud account or API key needed', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Compliant Nominatim geocoding with two-tier cache', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('OpenRouteService & OSRM turn-by-turn directions', 'gmap-embed'); ?></li>
                                    </ul>
                                </div>
                                <input type="radio" name="wgm_wizard_engine" value="leaflet_openfreemap" <?php checked($wgm_wizard_engine, 'leaflet_openfreemap'); ?> style="display:none;" />
                            </div>

                            <!-- Option 2: Google Maps Platform -->
                            <div class="wgm_engine_card<?php echo $wgm_wizard_engine === 'google_maps' ? ' active' : ''; ?>" data-engine="google_maps">
                                <div class="wgm_engine_card_badge wgm_badge_google">
                                    <i class="fas fa-key"></i> <?php esc_html_e('Google Cloud Account Required', 'gmap-embed'); ?>
                                </div>
                                <div class="wgm_engine_card_header">
                                    <div class="wgm_engine_card_icon">
                                        <img src="<?php echo esc_url(plugins_url('../assets/images/wgmp-platform-icon.png', __FILE__)); ?>" style="max-width: 28px; vertical-align: middle;" alt="<?php esc_attr_e('Google Maps', 'gmap-embed'); ?>" />
                                    </div>
                                    <div class="wgm_engine_card_title">
                                        <h3><?php esc_html_e('Google Maps Platform', 'gmap-embed'); ?></h3>
                                        <span class="wgm_engine_card_subtitle"><?php esc_html_e('Official Google Maps JavaScript API', 'gmap-embed'); ?></span>
                                    </div>
                                </div>
                                <div class="wgm_engine_card_body">
                                    <p><?php esc_html_e('Industry-standard mapping with satellite imagery, interactive Street View with Pegman, Google Places address search, and Google directions.', 'gmap-embed'); ?></p>
                                    <ul class="wgm_engine_feature_list">
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Roadmap, Satellite, Hybrid & Terrain map types', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Interactive Street View & Pegman navigation', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('$200 free monthly credit from Google Cloud', 'gmap-embed'); ?></li>
                                    </ul>
                                </div>
                                <input type="radio" name="wgm_wizard_engine" value="google_maps" <?php checked($wgm_wizard_engine, 'google_maps'); ?> style="display:none;" />
                            </div>

                            <!-- Option 3: Stadia Maps -->
                            <div class="wgm_engine_card<?php echo $wgm_wizard_engine === 'leaflet_stadia' ? ' active' : ''; ?>" data-engine="leaflet_stadia">
                                <div class="wgm_engine_card_badge wgm_badge_stadia">
                                    <i class="fas fa-palette"></i> <?php esc_html_e('Modern Cartography • Free Tier', 'gmap-embed'); ?>
                                </div>
                                <div class="wgm_engine_card_header">
                                    <div class="wgm_engine_card_icon">
                                        <i class="fas fa-layer-group" style="color: #7e22ce; font-size: 28px;"></i>
                                    </div>
                                    <div class="wgm_engine_card_title">
                                        <h3><?php esc_html_e('Stadia Maps', 'gmap-embed'); ?></h3>
                                        <span class="wgm_engine_card_subtitle"><?php esc_html_e('Leaflet Presets • Clean & Dark Modes', 'gmap-embed'); ?></span>
                                    </div>
                                </div>
                                <div class="wgm_engine_card_body">
                                    <p><?php esc_html_e('Modern, elegant map themes including Alidade Smooth, Dark Mode, Stadia Outdoors, and classic Stamen Toner.', 'gmap-embed'); ?></p>
                                    <ul class="wgm_engine_feature_list">
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Fast global Anycast CDN with Retina @2x support', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Generous free tier for non-commercial & dev sites', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Bundled Nominatim search & OSRM routing', 'gmap-embed'); ?></li>
                                    </ul>
                                </div>
                                <input type="radio" name="wgm_wizard_engine" value="leaflet_stadia" <?php checked($wgm_wizard_engine, 'leaflet_stadia'); ?> style="display:none;" />
                            </div>

                            <!-- Option 4: MapTiler -->
                            <div class="wgm_engine_card<?php echo $wgm_wizard_engine === 'leaflet_maptiler' ? ' active' : ''; ?>" data-engine="leaflet_maptiler">
                                <div class="wgm_engine_card_badge wgm_badge_maptiler">
                                    <i class="fas fa-satellite"></i> <?php esc_html_e('Streets & Satellite • Free Tier', 'gmap-embed'); ?>
                                </div>
                                <div class="wgm_engine_card_header">
                                    <div class="wgm_engine_card_icon">
                                        <i class="fas fa-satellite-dish" style="color: #c2410c; font-size: 28px;"></i>
                                    </div>
                                    <div class="wgm_engine_card_title">
                                        <h3><?php esc_html_e('MapTiler', 'gmap-embed'); ?></h3>
                                        <span class="wgm_engine_card_subtitle"><?php esc_html_e('Leaflet Presets • Streets & Imagery', 'gmap-embed'); ?></span>
                                    </div>
                                </div>
                                <div class="wgm_engine_card_body">
                                    <p><?php esc_html_e('Crisp vector and raster tiles with Streets v2, global high-res Satellite photography, and Topo contour lines.', 'gmap-embed'); ?></p>
                                    <ul class="wgm_engine_feature_list">
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Crystal clear satellite and hybrid imagery', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Free tier with up to 100,000 monthly tile requests', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Bundled Nominatim search & OSRM routing', 'gmap-embed'); ?></li>
                                    </ul>
                                </div>
                                <input type="radio" name="wgm_wizard_engine" value="leaflet_maptiler" <?php checked($wgm_wizard_engine, 'leaflet_maptiler'); ?> style="display:none;" />
                            </div>

                            <!-- LocationIQ Engine Card -->
                            <div class="wgm_engine_card<?php echo $wgm_wizard_engine === 'leaflet_locationiq' ? ' active' : ''; ?>" data-engine="leaflet_locationiq">
                                <div class="wgm_engine_card_badge" style="background:#0284c7; color:#fff;">
                                    <?php esc_html_e('5,000 Free Req/Day • Fast Suite', 'gmap-embed'); ?>
                                </div>
                                <div class="wgm_engine_card_header">
                                    <div class="wgm_engine_card_icon">
                                        <i class="fas fa-cubes" style="color: #0284c7; font-size: 28px;"></i>
                                    </div>
                                    <div class="wgm_engine_card_title">
                                        <h3><?php esc_html_e('LocationIQ', 'gmap-embed'); ?></h3>
                                        <span class="wgm_engine_card_subtitle"><?php esc_html_e('Leaflet Presets • 1-Token Full Suite', 'gmap-embed'); ?></span>
                                    </div>
                                </div>
                                <div class="wgm_engine_card_body">
                                    <p><?php esc_html_e('All-in-one mapping with 5,000 free daily requests. Powers Streets tiles, fast search, and turn-by-turn directions with a single access token.', 'gmap-embed'); ?></p>
                                    <ul class="wgm_engine_feature_list">
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('1 access token for Tiles, Geocoding & Routing', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Generous 5,000 free requests per day', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Streets, Dark, and Light styles included', 'gmap-embed'); ?></li>
                                    </ul>
                                </div>
                                <input type="radio" name="wgm_wizard_engine" value="leaflet_locationiq" <?php checked($wgm_wizard_engine, 'leaflet_locationiq'); ?> style="display:none;" />
                            </div>

                            <!-- Microsoft Azure Maps Engine Card -->
                            <div class="wgm_engine_card<?php echo $wgm_wizard_engine === 'azure_maps' ? ' active' : ''; ?>" data-engine="azure_maps">
                                <div class="wgm_engine_card_badge" style="background:#0d9488; color:#fff;">
                                    <?php esc_html_e('Enterprise SLA • Microsoft Cloud', 'gmap-embed'); ?>
                                </div>
                                <div class="wgm_engine_card_header">
                                    <div class="wgm_engine_card_icon">
                                        <i class="fab fa-microsoft" style="color: #0d9488; font-size: 28px;"></i>
                                    </div>
                                    <div class="wgm_engine_card_title">
                                        <h3><?php esc_html_e('Microsoft Azure Maps', 'gmap-embed'); ?></h3>
                                        <span class="wgm_engine_card_subtitle"><?php esc_html_e('Enterprise Grade • Azure Subscription', 'gmap-embed'); ?></span>
                                    </div>
                                </div>
                                <div class="wgm_engine_card_body">
                                    <p><?php esc_html_e('Microsoft cloud-native vector maps with enterprise security, global compliance, search geocoding, and routing.', 'gmap-embed'); ?></p>
                                    <ul class="wgm_engine_feature_list">
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('1 subscription key for Tiles, Geocoding & Routing', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Azure Maps Web SDK v3 vector & satellite rendering', 'gmap-embed'); ?></li>
                                        <li><i class="fas fa-check"></i> <?php esc_html_e('Enterprise SLA & ISO/SOC/HIPAA compliance', 'gmap-embed'); ?></li>
                                    </ul>
                                </div>
                                <input type="radio" name="wgm_wizard_engine" value="azure_maps" <?php checked($wgm_wizard_engine, 'azure_maps'); ?> style="display:none;" />
                            </div>
                        </div>

                        <div class="wgm-col-full" style="text-align: center; margin-top: 20px;">
                            <span id="wgm_engine_selection_note" class="wgm_engine_note">
                                <i class="fas fa-info-circle"></i> <?php esc_html_e('Selected: OpenFreeMap — You will NOT need an API key to complete setup!', 'gmap-embed'); ?>
                            </span>
                        </div>
                    </div>
                </div>

                <!--Get API key-->
                <div id="wpgmap_api_key_step" class="wgm_setup_content wgm_box">
                    <!-- Google Maps API Key Box -->
                    <div id="wgm_step_google_box" class="wgm_row">
                        <div class="wgm-col-full">
                            <span class="wgm_heading"><?php esc_html_e('Create an API Key from Google Maps Platform', 'gmap-embed'); ?></span>
                            <p class="wgm_text_center" style="margin-top: 20px;">
                                <?php esc_html_e('Click on the button below to get your API key from Google Cloud Console, then paste it below:', 'gmap-embed'); ?>
                            </p>
                        </div>

                        <div class="wgm-col-full" style="text-align: center;margin-top: 30px;margin-bottom: 20px;">
                            <div class="button button-secondary wgm_api_create_gplatform"
                                title="<?php esc_attr_e('Powered by Google Maps Platform', 'gmap-embed'); ?>"
                                style="height: 40px;line-height: 40px;">
                                <img src="<?php echo esc_url(plugins_url('../assets/images/wgmp-platform-icon.png', __FILE__)); ?>"
                                    style="max-width: 30px; vertical-align: middle;"
                                    alt="<?php esc_attr_e('Google Maps Platform', 'gmap-embed'); ?>">
                                <?php esc_html_e(' Get a Google API Key', 'gmap-embed'); ?>
                            </div>
                        </div>

                        <div class="wgm-col-full" style="margin-bottom: 20px;margin-top: 20px;">
                            <span class="wgm_heading" style="font-size: 20px;"><?php esc_html_e('Enter your Google API key below', 'gmap-embed'); ?></span>
                        </div>

                        <div class="wgm-col-full" style="text-align: center">
                            <div class="wgm_w_60">
                                <input type="text" name="wgm_key"
                                    style="text-align: center;width: 400px;padding: 6px 0;" autofocus
                                    placeholder="<?php esc_attr_e('AIzaSy...', 'gmap-embed'); ?>"
                                    value="<?php echo esc_html(get_option('wpgmap_api_key')); ?>" size="60"
                                    id="wgm_key" />
                            </div>
                        </div>
                    </div>

                    <!-- Stadia Maps API Key Box -->
                    <div id="wgm_step_stadia_box" class="wgm_row" style="display:none;">
                        <div class="wgm-col-full">
                            <span class="wgm_heading"><?php esc_html_e('Enter Your Stadia Maps API Key', 'gmap-embed'); ?></span>
                            <p class="wgm_text_center" style="margin-top: 20px;">
                                <?php esc_html_e('Stadia Maps provides high-contrast clean styles including Alidade Smooth, Dark Mode, and Outdoors.', 'gmap-embed'); ?>
                            </p>
                        </div>

                        <div class="wgm-col-full" style="text-align: center;margin-top: 25px;margin-bottom: 20px;">
                            <a href="https://client.stadiamaps.com/signup/" target="_blank" rel="noopener" class="button button-secondary" style="height: 40px;line-height: 38px; padding: 0 20px;">
                                <i class="fas fa-layer-group" style="color: #7e22ce; margin-right: 6px;"></i>
                                <?php esc_html_e('Get Free Stadia Maps Key', 'gmap-embed'); ?>
                                <i class="fas fa-external-link-alt" style="font-size: 11px; margin-left: 6px;"></i>
                            </a>
                        </div>

                        <div class="wgm-col-full" style="margin-bottom: 15px;margin-top: 15px;">
                            <span class="wgm_heading" style="font-size: 20px;"><?php esc_html_e('Enter your Stadia API Key below', 'gmap-embed'); ?></span>
                        </div>

                        <div class="wgm-col-full" style="text-align: center">
                            <div class="wgm_w_60">
                                <input type="text" name="wgm_stadia_key" id="wgm_stadia_key"
                                    style="text-align: center;width: 400px;padding: 6px 0;"
                                    placeholder="<?php esc_attr_e('Enter your Stadia API Key here', 'gmap-embed'); ?>"
                                    value="<?php echo esc_attr(get_option('_wgm_stadia_api_key')); ?>" size="60" />
                            </div>
                        </div>
                    </div>

                    <!-- MapTiler API Key Box -->
                    <div id="wgm_step_maptiler_box" class="wgm_row" style="display:none;">
                        <div class="wgm-col-full">
                            <span class="wgm_heading"><?php esc_html_e('Enter Your MapTiler API Key', 'gmap-embed'); ?></span>
                            <p class="wgm_text_center" style="margin-top: 20px;">
                                <?php esc_html_e('MapTiler provides high-detail Streets v2, global Satellite imagery, and Topo elevation maps.', 'gmap-embed'); ?>
                            </p>
                        </div>

                        <div class="wgm-col-full" style="text-align: center;margin-top: 25px;margin-bottom: 20px;">
                            <a href="https://cloud.maptiler.com/account/keys/" target="_blank" rel="noopener" class="button button-secondary" style="height: 40px;line-height: 38px; padding: 0 20px;">
                                <i class="fas fa-satellite-dish" style="color: #c2410c; margin-right: 6px;"></i>
                                <?php esc_html_e('Get Free MapTiler Key', 'gmap-embed'); ?>
                                <i class="fas fa-external-link-alt" style="font-size: 11px; margin-left: 6px;"></i>
                            </a>
                        </div>

                        <div class="wgm-col-full" style="margin-bottom: 15px;margin-top: 15px;">
                            <span class="wgm_heading" style="font-size: 20px;"><?php esc_html_e('Enter your MapTiler API Key below', 'gmap-embed'); ?></span>
                        </div>

                        <div class="wgm-col-full" style="text-align: center">
                            <div class="wgm_w_60">
                                <input type="text" name="wgm_maptiler_key" id="wgm_maptiler_key"
                                    style="text-align: center;width: 400px;padding: 6px 0;"
                                    placeholder="<?php esc_attr_e('Enter your MapTiler API Key here', 'gmap-embed'); ?>"
                                    value="<?php echo esc_attr(get_option('_wgm_maptiler_api_key')); ?>" size="60" />
                            </div>
                        </div>
                    </div>

                    <!-- LocationIQ Access Token Box -->
                    <div id="wgm_step_locationiq_box" class="wgm_row" style="display:none;">
                        <div class="wgm-col-full">
                            <span class="wgm_heading"><?php esc_html_e('Enter Your LocationIQ Access Token', 'gmap-embed'); ?></span>
                            <p class="wgm_text_center" style="margin-top: 20px;">
                                <?php esc_html_e('A single LocationIQ token activates Tiles, Address Autocomplete, and Directions routing with 5,000 free requests per day.', 'gmap-embed'); ?>
                            </p>
                        </div>

                        <div class="wgm-col-full" style="text-align: center;margin-top: 25px;margin-bottom: 20px;">
                            <a href="https://locationiq.com/sandbox" target="_blank" rel="noopener" class="button button-secondary" style="height: 40px;line-height: 38px; padding: 0 20px;">
                                <i class="fas fa-cubes" style="color: #0284c7; margin-right: 6px;"></i>
                                <?php esc_html_e('Get Free LocationIQ Access Token', 'gmap-embed'); ?>
                                <i class="fas fa-external-link-alt" style="font-size: 11px; margin-left: 6px;"></i>
                            </a>
                        </div>

                        <div class="wgm-col-full" style="margin-bottom: 15px;margin-top: 15px;">
                            <span class="wgm_heading" style="font-size: 20px;"><?php esc_html_e('Enter your LocationIQ Token below', 'gmap-embed'); ?></span>
                        </div>

                        <div class="wgm-col-full" style="text-align: center">
                            <div class="wgm_w_60">
                                <input type="text" name="wgm_locationiq_key" id="wgm_locationiq_key"
                                    style="text-align: center;width: 400px;padding: 6px 0;"
                                    placeholder="<?php esc_attr_e('pk.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'gmap-embed'); ?>"
                                    value="<?php echo esc_attr(get_option('_wgm_locationiq_api_key')); ?>" size="60" />
                            </div>
                        </div>
                    </div>

                    <!-- Azure Maps Subscription Key Box -->
                    <div id="wgm_step_azure_box" class="wgm_row" style="display:none;">
                        <div class="wgm-col-full">
                            <span class="wgm_heading"><?php esc_html_e('Enter Your Azure Maps Subscription Key', 'gmap-embed'); ?></span>
                            <p class="wgm_text_center" style="margin-top: 20px;">
                                <?php esc_html_e('A single Microsoft Azure Maps key activates Vector Tiles, Address Search, and Route Directions under your Azure subscription.', 'gmap-embed'); ?>
                            </p>
                        </div>

                        <div class="wgm-col-full" style="text-align: center;margin-top: 25px;margin-bottom: 20px;">
                            <a href="https://portal.azure.com/#create/Microsoft.AzureMaps" target="_blank" rel="noopener" class="button button-secondary" style="height: 40px;line-height: 38px; padding: 0 20px;">
                                <i class="fab fa-microsoft" style="color: #0d9488; margin-right: 6px;"></i>
                                <?php esc_html_e('Get Azure Maps Subscription Key', 'gmap-embed'); ?>
                                <i class="fas fa-external-link-alt" style="font-size: 11px; margin-left: 6px;"></i>
                            </a>
                        </div>

                        <div class="wgm-col-full" style="margin-bottom: 15px;margin-top: 15px;">
                            <span class="wgm_heading" style="font-size: 20px;"><?php esc_html_e('Enter your Azure Maps Subscription Key below', 'gmap-embed'); ?></span>
                        </div>

                        <div class="wgm-col-full" style="text-align: center">
                            <div class="wgm_w_60">
                                <input type="text" name="wgm_azure_key" id="wgm_azure_key"
                                    style="text-align: center;width: 400px;padding: 6px 0;"
                                    placeholder="<?php esc_attr_e('Enter Azure Maps Primary or Secondary Key', 'gmap-embed'); ?>"
                                    value="<?php echo esc_attr(get_option('_wgm_azure_subscription_key')); ?>" size="60" />
                            </div>
                        </div>
                    </div>

                    <div class="wgm-col-full" style="text-align: center; margin-top: 20px;">
                        &nbsp;&nbsp;<?php esc_html_e('If you face any issues, please review our', 'gmap-embed'); ?> <a
                            href="<?php echo esc_url('https://wpgooglemap.com/documentation/wp-google-map-quick-installation?utm_source=gmap-embed&utm_medium=wordpress-plugin&utm_campaign=documentation&utm_content=setup-wizard-quick-install-link'); ?>"
                            target="_blank"><i class="fas fa-external-link-alt"></i>
                            <?php esc_html_e('Documentation', 'gmap-embed'); ?>
                        </a>
                    </div>
                </div>
                <!-- Language and Regional Setup-->
                <div id="wpgmap_lang_regional" class="wgm_setup_content wgm_box">
                    <div class="wgm_row">
                        <div class="wgm-col-full">
                            <span
                                class="wgm_heading"><?php esc_html_e('Language and Regional Setup', 'gmap-embed'); ?></span>
                            <p class="wgm_text_center wgm_mb_40">
                                <?php esc_html_e('You can customize your Google Map title & contents by setting up Language and Regional setup', 'gmap-embed'); ?>
                            </p>
                        </div>
                        <div class="wgm-col-full wgm_d_flex wgm_mb_15">
                            <label><?php esc_html_e('Map Language:', 'gmap-embed'); ?></label>
                            <div class="wgm_w_60">
                                <select id="wgm_gmap_lng" name="srm_gmap_lng" class="regular-text">
                                    <?php
                                    $gmap_embed_languages = gmap_embed_get_languages();
                                    if (count($gmap_embed_languages) > 0) {
                                        foreach ($gmap_embed_languages as $gmap_embed_lng_key => $gmap_embed_language) {
                                            $gmap_embed_selected = '';
                                            if (get_option('srm_gmap_lng', 'en') === $gmap_embed_lng_key) {
                                                $gmap_embed_selected = 'selected';
                                            }
                                            echo "<option value='" . esc_attr($gmap_embed_lng_key) . "' " . esc_attr($gmap_embed_selected) . '>' . esc_html($gmap_embed_language) . '</option>';
                                        }
                                    }
                                    ?>
                                </select>
                                <p class="description" id="tagline-description" style="font-style: italic;">
                                    <?php esc_html_e('Choose your desired map language', 'gmap-embed'); ?>
                                </p>
                            </div>
                        </div>
                        <br>
                        <div class="wgm-col-full wgm_d_flex">
                            <label><?php esc_html_e('Regional Area:', 'gmap-embed'); ?></label>
                            <div class="wgm_w_60">
                                <select id="wgm_region" name="wgm_region" class="regular-text">
                                    <?php
                                    $gmap_embed_regions = gmap_embed_get_regions();
                                    if (count($gmap_embed_regions) > 0) {
                                        foreach ($gmap_embed_regions as $gmap_embed_region_key => $gmap_embed_region) {
                                            $gmap_embed_selected = '';
                                            if (get_option('srm_gmap_region', 'US') === $gmap_embed_region_key) {
                                                $gmap_embed_selected = 'selected';
                                            }
                                            echo "<option value='" . esc_attr($gmap_embed_region_key) . "' " . esc_attr($gmap_embed_selected) . '>' . esc_html($gmap_embed_region) . '</option>';
                                        }
                                    }
                                    ?>
                                </select>
                                <p class="description" id="tagline-description" style="font-style: italic;">
                                    <?php esc_html_e('Choose your regional area', 'gmap-embed'); ?>
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </form>
        </div>

        <div class="wgm_setup_footer">
            <button id="wgm_prev" class="button wgm_btn" style="display: none;">
                &lt; <?php esc_html_e('Previous', 'gmap-embed'); ?></button>
            <button id="wgm_next" class="button wgm_btn"
                style="display: inline;"><?php esc_html_e('Next', 'gmap-embed'); ?> &gt;
            </button>
            <button id="wgm_save" style="display: none"
                class="button wgm_btn wpgmap-setup-wizard-save"><?php esc_html_e('Finish', 'gmap-embed'); ?></button>
            <div class="wgm-col-full wgm_d_flex">
                <a
                    href="<?php echo esc_url(admin_url() . 'admin.php?page=wpgmapembed'); ?>"><?php esc_html_e('Skip Setup Wizard', 'gmap-embed'); ?></a>
            </div>
        </div>
    </div>
</div>
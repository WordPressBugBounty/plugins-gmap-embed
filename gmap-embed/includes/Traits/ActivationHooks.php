<?php

namespace WGMSRM\Traits;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Trait ActivationHooks: Do something on plugin activation
 */
trait ActivationHooks
{

	/**
	 * Do after activation
	 *
	 * @param $plugin
	 * @param $network_activation
	 */
	public function wpgmap_do_after_activation($plugin, $network_activation)
	{
		$expected_basename = defined('WGM_PLUGIN_PATH')
			? plugin_basename(WGM_PLUGIN_PATH . 'srm_gmap_embed.php')
			: 'gmap-embed/srm_gmap_embed.php';

		if (is_string($plugin) && ($plugin === $expected_basename || $plugin === 'gmap-embed/srm_gmap_embed.php')) {
			$this->maybe_seed_fresh_install_engine_defaults();
		}

		// In case of existing installation
		if (get_option('gmap_embed_activation_time', false) == false) {
			update_option('gmap_embed_activation_time', time());
		}

		// In case of existing installation
		if (get_option('_wgm_enable_direction_form_auto_complete', false) == false) {
			update_option('_wgm_enable_direction_form_auto_complete', 'Y');
		}
	}

	/**
	 * Seed keyless OpenStreetMap & Leaflet defaults strictly on fresh installations
	 * so new users have a working map immediately without breaking existing 2.0.1 upgrades.
	 */
	private function maybe_seed_fresh_install_engine_defaults()
	{
		if (get_option('_wgm_map_engine', false) !== false) {
			return;
		}
		if (trim((string) get_option('wpgmap_api_key', '')) !== '') {
			return;
		}
		if (get_option('gmap_embed_activation_time', false) !== false) {
			return;
		}

		$existing_maps = get_posts(
			array(
				'post_type'      => 'wpgmapembed',
				'post_status'    => 'any',
				'posts_per_page' => 1,
				'fields'         => 'ids',
				'no_found_rows'  => true,
			)
		);
		if (!empty($existing_maps)) {
			return;
		}

		update_option('_wgm_map_engine', 'leaflet_openfreemap', 'yes');
		update_option('_wgm_address_provider', 'nominatim', 'yes');
		update_option('_wgm_directions_provider', 'osrm', 'yes');
		if (get_option('_wgm_rebrand_210_notice_state', false) === false) {
			update_option('_wgm_rebrand_210_notice_state', 'skip_fresh', false);
		}
	}
}

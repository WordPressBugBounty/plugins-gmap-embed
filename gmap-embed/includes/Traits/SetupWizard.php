<?php

namespace WGMSRM\Traits;

/**
 * Trait SetupWizard
 */
trait SetupWizard
{

	/**
	 * Setup Wizard view
	 *
	 * @since 1.7.5
	 */
	public function wpgmap_setup_wizard()
	{
		if (!current_user_can('manage_options')) {
			wp_die(esc_html__('You do not have permission to access this page.', 'gmap-embed'));
		}
		require WGM_PLUGIN_PATH . 'admin/includes/wpgmap_setup_wizard.php';
	}

	/**
	 * Save setup wizard information
	 *
	 * @since 1.7.5
	 */
	public function wpgmap_save_setup_wizard()
	{
		$nonce_key = isset($_POST['nonce']) ? 'nonce' : '_wpnonce';
		check_ajax_referer('wpgmapembed_save_setup_wizard', $nonce_key);

		if (!current_user_can('manage_options')) {
			echo wp_json_encode(['responseCode' => 403, 'message' => esc_html__('Unauthorized access.', 'gmap-embed')]);
			die();
		}
		$engine = isset($_POST['wgm_map_engine']) ? sanitize_text_field(wp_unslash($_POST['wgm_map_engine'])) : 'leaflet_openfreemap';
		$api_key = isset($_POST['wgm_api_key']) ? sanitize_text_field(wp_unslash($_POST['wgm_api_key'])) : '';
		$stadia_key = isset($_POST['wgm_stadia_key']) ? sanitize_text_field(wp_unslash($_POST['wgm_stadia_key'])) : '';
		$maptiler_key = isset($_POST['wgm_maptiler_key']) ? sanitize_text_field(wp_unslash($_POST['wgm_maptiler_key'])) : '';
		$locationiq_key = isset($_POST['wgm_locationiq_key']) ? sanitize_text_field(wp_unslash($_POST['wgm_locationiq_key'])) : '';
		$azure_key = isset($_POST['wgm_azure_key']) ? sanitize_text_field(wp_unslash($_POST['wgm_azure_key'])) : '';
		$language = isset($_POST['wgm_language']) ? sanitize_text_field(wp_unslash($_POST['wgm_language'])) : '';
		$regional_area = isset($_POST['wgm_regional_area']) ? sanitize_text_field(wp_unslash($_POST['wgm_regional_area'])) : '';

		// If Google Maps is chosen, API key is required
		if ($engine === 'google_maps' && empty($api_key)) {
			$response = array('responseCode' => 101);
			echo wp_json_encode($response);
			die();
		}
		if ($engine === 'leaflet_stadia' && empty($stadia_key)) {
			$response = array('responseCode' => 101);
			echo wp_json_encode($response);
			die();
		}
		if ($engine === 'leaflet_maptiler' && empty($maptiler_key)) {
			$response = array('responseCode' => 101);
			echo wp_json_encode($response);
			die();
		}
		if ($engine === 'leaflet_locationiq' && empty($locationiq_key)) {
			$response = array('responseCode' => 101);
			echo wp_json_encode($response);
			die();
		}
		if ($engine === 'azure_maps' && empty($azure_key)) {
			$response = array('responseCode' => 101);
			echo wp_json_encode($response);
			die();
		}
		if (empty($language)) {
			$response = array('responseCode' => 102);
			echo wp_json_encode($response);
			die();
		}
		if (empty($regional_area)) {
			$response = array('responseCode' => 103);
			echo wp_json_encode($response);
			die();
		}

		// Configure engines and providers based on onboarding choice
		if ($engine === 'leaflet_openfreemap') {
			update_option('_wgm_map_engine', 'leaflet_openfreemap', 'yes');
			update_option('_wgm_address_provider', 'nominatim', 'yes');
			update_option('_wgm_directions_provider', 'osrm', 'yes');
			if (!empty($api_key)) {
				update_option('wpgmap_api_key', sanitize_text_field($api_key), 'yes');
			}
		} elseif ($engine === 'leaflet_stadia') {
			update_option('_wgm_map_engine', 'leaflet_stadia', 'yes');
			update_option('_wgm_stadia_api_key', sanitize_text_field($stadia_key), 'yes');
			update_option('_wgm_stadia_style', 'alidade_smooth', 'yes');
			update_option('_wgm_address_provider', 'nominatim', 'yes');
			update_option('_wgm_directions_provider', 'osrm', 'yes');
		} elseif ($engine === 'leaflet_maptiler') {
			update_option('_wgm_map_engine', 'leaflet_maptiler', 'yes');
			update_option('_wgm_maptiler_api_key', sanitize_text_field($maptiler_key), 'yes');
			update_option('_wgm_maptiler_style', 'streets-v2', 'yes');
			update_option('_wgm_address_provider', 'nominatim', 'yes');
			update_option('_wgm_directions_provider', 'osrm', 'yes');
		} elseif ($engine === 'leaflet_locationiq') {
			update_option('_wgm_map_engine', 'leaflet_locationiq', 'yes');
			update_option('_wgm_locationiq_api_key', sanitize_text_field($locationiq_key), 'yes');
			update_option('_wgm_locationiq_style', 'streets', 'yes');
			update_option('_wgm_address_provider', 'locationiq', 'yes');
			update_option('_wgm_directions_provider', 'locationiq', 'yes');
		} elseif ($engine === 'azure_maps') {
			update_option('_wgm_map_engine', 'azure_maps', 'yes');
			update_option('_wgm_azure_subscription_key', sanitize_text_field($azure_key), 'yes');
			update_option('_wgm_azure_style', 'road', 'yes');
			update_option('_wgm_address_provider', 'azure', 'yes');
			update_option('_wgm_directions_provider', 'azure', 'yes');
		} else {
			update_option('_wgm_map_engine', 'google_maps', 'yes');
			update_option('_wgm_address_provider', 'google', 'yes');
			update_option('_wgm_directions_provider', 'google', 'yes');
			update_option('wpgmap_api_key', sanitize_text_field($api_key), 'yes');
		}

		update_option('srm_gmap_lng', sanitize_text_field($language), 'yes');
		update_option('srm_gmap_region', sanitize_text_field($regional_area), 'yes');
		update_option('wgm_is_quick_setup_done', 'Y', 'yes');
		$response = array('responseCode' => 200);
		echo wp_json_encode($response);
		die();
	}
}

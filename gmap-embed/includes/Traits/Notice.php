<?php

namespace WGMSRM\Traits;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Trait Notice
 */
trait Notice
{

	/**
	 * Generate Different types of notices
	 */
	public function gmap_embed_notice_generate()
	{
		// Review admin notice
		$this->gmap_embed_generate_admin_review_notice();

		// One-time transition notice for existing <=2.0.1 users upgraded to Easy Map Builder (v2.1.0)
		if ($this->wgm_render_rebrand_210_notice()) {
			return;
		}

		// No API key / onboarding admin notice (deferred while rebrand notice is shown to avoid stacking)
		$this->wgm_no_api_key_added_notice();
	}

	/**
	 * Resolve and persist whether the v2.1.0 rebrand notice applies to this site.
	 *
	 * @return string 'pending'|'dismissed'|'skip_fresh'
	 */
	private function resolve_rebrand_210_notice_state()
	{
		$state = get_option('_wgm_rebrand_210_notice_state', false);
		if (in_array($state, array('pending', 'dismissed', 'skip_fresh'), true)) {
			return $state;
		}

		$has_legacy_fingerprint = (
			get_option('_wgm_db_version', 'none') !== 'none'
			|| get_option('gmap_embed_activation_time', false) !== false
			|| trim((string) get_option('wpgmap_api_key', '')) !== ''
			|| get_option('gmap_embed_is_review_done', false) !== false
			|| get_option('wgm_is_quick_setup_done', false) !== false
		);

		if (!$has_legacy_fingerprint) {
			$existing_maps = get_posts(
				array(
					'post_type'      => 'wpgmapembed',
					'post_status'    => 'any',
					'posts_per_page' => 1,
					'fields'         => 'ids',
					'no_found_rows'  => true,
				)
			);
			$has_legacy_fingerprint = !empty($existing_maps);
		}

		$resolved = $has_legacy_fingerprint ? 'pending' : 'skip_fresh';
		update_option('_wgm_rebrand_210_notice_state', $resolved, false);
		return $resolved;
	}

	/**
	 * Render a one-time informational notice for existing users upgraded from WP Google Map to Easy Map Builder.
	 *
	 * @return bool True if the notice was rendered.
	 */
	public function wgm_render_rebrand_210_notice()
	{
		if (!current_user_can('manage_options')) {
			return false;
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Reading current admin screen slug only.
		$current_page = isset($_GET['page']) ? sanitize_text_field(wp_unslash($_GET['page'])) : '';
		if ($current_page === 'wgm_setup_wizard') {
			return false;
		}

		if ($this->resolve_rebrand_210_notice_state() !== 'pending') {
			return false;
		}

		$maps_url     = esc_url(admin_url('admin.php?page=wpgmapembed'));
		$settings_url = esc_url(admin_url('admin.php?page=wpgmapembed-settings#wgm_advanced_settings'));
		$allowed_html = array(
			'strong' => array(),
			'code'   => array(),
		);

		$body_html = __(
			'<strong>WP Google Map is now Easy Map Builder!</strong> Nothing broke — all of your existing maps, markers, API keys, and <code>[gmap-embed]</code> shortcodes continue working identically without any changes. We updated the name because the plugin now supports <strong>7+ map engines</strong> (including free <strong>OpenStreetMap &amp; Leaflet</strong> with no API key, <strong>Google Maps</strong>, <strong>Azure Maps</strong>, <strong>Stadia Maps</strong>, <strong>MapTiler</strong>, and <strong>LocationIQ</strong>). You can find everything under <strong>Easy Map Builder</strong> in the left sidebar.',
			'gmap-embed'
		);

		$this->enqueue_admin_notice_dismiss_script();
		?>
		<div class="notice notice-info is-dismissible wgm-admin-rebrand-notice" data-wgm-notice-type="rebrand_210" data-wgm-notice-engine="">
			<p><?php echo wp_kses($body_html, $allowed_html); ?></p>
			<p>
				<a href="<?php echo esc_url($maps_url); ?>" class="button button-primary" style="margin-right:8px;"><?php esc_html_e('View Your Maps', 'gmap-embed'); ?></a>
				<a href="<?php echo esc_url($settings_url); ?>" class="button button-secondary" style="margin-right:10px;"><?php esc_html_e('Explore Map Engines', 'gmap-embed'); ?></a>
				<button type="button" class="button-link wgm-rebrand-dismiss-btn" style="vertical-align:middle;"><?php esc_html_e('Got it, dismiss', 'gmap-embed'); ?></button>
			</p>
		</div>
		<?php

		return true;
	}


	public function wgm_no_api_key_added_notice()
	{
		if (!current_user_can('manage_options')) {
			return;
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Reading current admin screen slug only.
		$current_page = isset($_GET['page']) ? sanitize_text_field(wp_unslash($_GET['page'])) : '';
		if ($current_page === 'wgm_setup_wizard') {
			return;
		}

		$active_engine = (string) get_option('_wgm_map_engine', 'google_maps');
		if ($active_engine === 'leaflet_osm') {
			$active_engine = 'leaflet_openfreemap';
		}

		$engine_requirements = array(
			'google_maps' => array(
				'label'  => __('Google Maps', 'gmap-embed'),
				'option' => 'wpgmap_api_key',
				'cred'   => __('Google Maps API Key', 'gmap-embed'),
			),
			'azure_maps' => array(
				'label'  => __('Microsoft Azure Maps', 'gmap-embed'),
				'option' => '_wgm_azure_subscription_key',
				'cred'   => __('Azure Maps Subscription Key', 'gmap-embed'),
			),
			'leaflet_maptiler' => array(
				'label'  => __('MapTiler', 'gmap-embed'),
				'option' => '_wgm_maptiler_api_key',
				'cred'   => __('MapTiler API Key', 'gmap-embed'),
			),
			'leaflet_locationiq' => array(
				'label'  => __('LocationIQ', 'gmap-embed'),
				'option' => '_wgm_locationiq_api_key',
				'cred'   => __('LocationIQ Access Token', 'gmap-embed'),
			),
			'leaflet_stadia' => array(
				'label'  => __('Stadia Maps', 'gmap-embed'),
				'option' => '_wgm_stadia_api_key',
				'cred'   => __('Stadia Maps API Key', 'gmap-embed'),
			),
			'custom_tile' => array(
				'label'  => __('Custom Tile Server', 'gmap-embed'),
				'option' => '_wgm_custom_tile_url',
				'cred'   => __('Tile / WMS Server URL', 'gmap-embed'),
			),
		);

		$wizard_url = esc_url(admin_url('admin.php?page=wgm_setup_wizard'));
		$settings_url = esc_url(admin_url('admin.php?page=wpgmapembed-settings#wgm_advanced_settings'));
		$docs_url = esc_url('https://wpgooglemap.com/documentation/wp-google-map-quick-installation?utm_source=wp_admin&utm_medium=admin_link&utm_campaign=header_notice');

		$allowed_html = array(
			'b'      => array(),
			'strong' => array(),
			'span'   => array('style' => array()),
			'i'      => array('class' => array()),
			'a'      => array(
				'href'   => array(),
				'style'  => array(),
				'target' => array(),
				'rel'    => array(),
			),
		);

		$notice_type = '';
		$notice_class = 'notice notice-info is-dismissible wgm-admin-onboarding-notice';
		$message_html = '';

		if (isset($engine_requirements[$active_engine])) {
			$req = $engine_requirements[$active_engine];
			$cred_val = trim((string) get_option($req['option'], ''));
			if ($req['option'] === 'wpgmap_api_key' && $cred_val === 'none') {
				$cred_val = '';
			}
			if ($cred_val !== '') {
				return;
			}
			if ((string) get_option('_wgm_dismissed_cred_notice', '') === $active_engine) {
				return;
			}

			$notice_type = 'credential';
			$notice_class = 'notice notice-warning is-dismissible wgm-admin-onboarding-notice';

			if ($active_engine === 'google_maps') {
				$message_html = sprintf(
					/* translators: 1: Quick Setup URL, 2: Advanced Settings URL, 3: Documentation URL */
					__('<strong>Easy Map Builder:</strong> Google Maps is active and requires a <strong>Google Maps API Key</strong>. Go to <span style="font-weight: bold;">Easy Map Builder</span> <i class="dashicons dashicons-arrow-right-alt2"></i> <a href="%1$s" style="text-decoration: none;font-weight: bold;">Quick Setup</a> to add your key, switch to <a href="%2$s" style="text-decoration: none;font-weight: bold;">OpenStreetMap &amp; Leaflet (Free, No API Key Required)</a>, or view <i class="dashicons dashicons-external"></i> <a href="%3$s" target="_blank" rel="noopener noreferrer" style="text-decoration: none;font-weight: bold;">Documentation</a>.', 'gmap-embed'),
					$wizard_url,
					$settings_url,
					$docs_url
				);
			} else {
				$message_html = sprintf(
					/* translators: 1: Map engine label, 2: Credential name, 3: Quick Setup URL, 4: Advanced Settings URL, 5: Documentation URL */
					__('<strong>Easy Map Builder:</strong> <strong>%1$s</strong> is active and requires a <strong>%2$s</strong>. Enter it in <a href="%3$s" style="text-decoration: none;font-weight: bold;">Quick Setup</a> or <a href="%4$s" style="text-decoration: none;font-weight: bold;">Settings</a>, or switch to OpenStreetMap &amp; Leaflet (No API Key Required). <i class="dashicons dashicons-external"></i> <a href="%5$s" target="_blank" rel="noopener noreferrer" style="text-decoration: none;font-weight: bold;">Documentation</a>', 'gmap-embed'),
					esc_html($req['label']),
					esc_html($req['cred']),
					$wizard_url,
					$settings_url,
					$docs_url
				);
			}
		} else {
			if ((string) get_option('wgm_is_quick_setup_done', 'N') === 'Y') {
				return;
			}
			if ((string) get_option('_wgm_onboarding_notice_dismissed', 'N') === 'Y') {
				return;
			}

			$notice_type = 'onboarding';
			$notice_class = 'notice notice-info is-dismissible wgm-admin-onboarding-notice';
			$message_html = sprintf(
				/* translators: 1: Quick Setup URL, 2: Documentation URL */
				__('<strong>Easy Map Builder:</strong> You are ready to create maps immediately with <strong>OpenStreetMap &amp; Leaflet (Free, No API Key Required)</strong>! Want Google Maps, Azure Maps, Stadia, MapTiler, or LocationIQ instead? Go to <span style="font-weight: bold;">Easy Map Builder</span> <i class="dashicons dashicons-arrow-right-alt2"></i> <a href="%1$s" style="text-decoration: none;font-weight: bold;">Quick Setup</a>, <i class="dashicons dashicons-external"></i> <a href="%2$s" target="_blank" rel="noopener noreferrer" style="text-decoration: none;font-weight: bold;">Documentation</a>.', 'gmap-embed'),
				$wizard_url,
				$docs_url
			);
		}

		$this->enqueue_admin_notice_dismiss_script();
		?>
		<div class="<?php echo esc_attr($notice_class); ?>" data-wgm-notice-type="<?php echo esc_attr($notice_type); ?>" data-wgm-notice-engine="<?php echo esc_attr($active_engine); ?>">
			<p><?php echo wp_kses($message_html, $allowed_html); ?></p>
		</div>
		<?php
	}

	/**
	 * Enqueue persistent dismiss handler for the multi-engine onboarding notice across WP Admin screens.
	 */
	private function enqueue_admin_notice_dismiss_script()
	{
		if (wp_script_is('wgm-admin-notice-dismiss', 'enqueued')) {
			return;
		}
		wp_register_script('wgm-admin-notice-dismiss', false, array('jquery'), defined('WGM_PLUGIN_VERSION') ? WGM_PLUGIN_VERSION : '2.1.0', true);
		wp_enqueue_script('wgm-admin-notice-dismiss');
		$dismiss_nonce = wp_create_nonce('wgm_dismiss_notice');
		$inline_js = 'jQuery(document).on("click", ".wgm-admin-onboarding-notice .notice-dismiss, .wgm-admin-rebrand-notice .notice-dismiss, .wgm-admin-rebrand-notice .wgm-rebrand-dismiss-btn", function (e) {'
			. ' var $trigger = jQuery(this);'
			. ' var $notice = $trigger.closest(".wgm-admin-onboarding-notice, .wgm-admin-rebrand-notice");'
			. ' if (!$notice.length) { return; }'
			. ' if ($trigger.hasClass("wgm-rebrand-dismiss-btn")) {'
			. ' e.preventDefault();'
			. ' $notice.fadeTo(150, 0, function () { $notice.slideUp(150, function () { $notice.remove(); }); });'
			. ' }'
			. ' jQuery.post(typeof ajaxurl !== "undefined" ? ajaxurl : ' . wp_json_encode(admin_url('admin-ajax.php')) . ', {'
			. ' action: "wgm_dismiss_admin_notice",'
			. ' _wpnonce: ' . wp_json_encode($dismiss_nonce) . ','
			. ' notice_type: $notice.data("wgm-notice-type") || "",'
			. ' engine: $notice.data("wgm-notice-engine") || ""'
			. ' });'
			. '});';
		wp_add_inline_script('wgm-admin-notice-dismiss', $inline_js);
	}

	/**
	 * Persist dismissal of onboarding, missing credential, or rebrand admin notice.
	 */
	public function wgm_ajax_dismiss_admin_notice()
	{
		check_ajax_referer('wgm_dismiss_notice', '_wpnonce');

		if (!current_user_can('manage_options')) {
			wp_send_json_error(array('message' => esc_html__('Unauthorized', 'gmap-embed')), 403);
		}

		$notice_type = isset($_POST['notice_type']) ? sanitize_text_field(wp_unslash($_POST['notice_type'])) : '';
		$engine = isset($_POST['engine']) ? sanitize_text_field(wp_unslash($_POST['engine'])) : '';

		if ($notice_type === 'onboarding') {
			update_option('_wgm_onboarding_notice_dismissed', 'Y', false);
		} elseif ($notice_type === 'credential' && $engine !== '') {
			update_option('_wgm_dismissed_cred_notice', $engine, false);
		} elseif ($notice_type === 'rebrand_210') {
			update_option('_wgm_rebrand_210_notice_state', 'dismissed', false);
		}

		wp_send_json_success();
	}

	/**
	 * Do something on review already button click
	 */
	public function review_already_did()
	{
		// Nonce verification for dismiss review
		if (!isset($_GET['wgm_review_nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_GET['wgm_review_nonce'])), 'wgm_review_action')) {
			wp_die(esc_html__('Security check failed.', 'gmap-embed'));
		}
		update_option('gmap_embed_is_review_done', true);
	}

	/**
	 * Do something on review later button click
	 */
	public function review_later()
	{
		// Nonce verification for later review
		if (!isset($_GET['wgm_review_nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_GET['wgm_review_nonce'])), 'wgm_review_action')) {
			wp_die(esc_html__('Security check failed.', 'gmap-embed'));
		}
		update_option('gmap_embed_is_review_snoozed', true);
		update_option('gmap_embed_review_snoozed_at', time());
	}

	/**
	 * Redirect to URL generate
	 *
	 * @return string
	 */
	public function redirect_to()
	{
		$request_uri_raw = '';
		if (isset($_SERVER['REQUEST_URI'])) {
			$request_uri_raw = filter_var(wp_unslash($_SERVER['REQUEST_URI']), FILTER_SANITIZE_URL);
		}
		$request_uri = wp_parse_url(sanitize_text_field($request_uri_raw), PHP_URL_PATH);
		$query_string = wp_parse_url(sanitize_text_field($request_uri_raw), PHP_URL_QUERY);
		parse_str($query_string, $current_url);
		$unset_array = array('dismiss', 'plugin', 'wgm_review_nonce', 'later');

		foreach ($unset_array as $value) {
			if (isset($current_url[$value])) {
				unset($current_url[$value]);
			}
		}
		$current_url = http_build_query($current_url);
		$redirect_url = $request_uri . ($current_url ? '?' . $current_url : '');
		return esc_url($redirect_url);
	}

	/**
	 * Generate admin panel review notice for Easy Map Builder plugin
	 */
	public function gmap_embed_generate_admin_review_notice()
	{
		$activation_time = get_option('gmap_embed_activation_time', false);
		$is_review_snoozed = get_option('gmap_embed_is_review_snoozed');
		$snoozed_time = get_option('gmap_embed_review_snoozed_at');

		// How may day's passed after activation
		$seconds_diff = time() - $activation_time;
		$passed_days = ($seconds_diff / 3600) / 24;

		// Snoozed how many day's before
		$seconds_diff = time() - $snoozed_time;
		$snoozed_before = ($seconds_diff / 3600) / 24;
		$is_review_done = get_option('gmap_embed_is_review_done');

		/**
		 *
		 * Review section will shows based on following cases
		 * Case 1: Passed three(3) days and not snoozed
		 * Case 2: Snoozed before 7 day's
		 */
		if ($is_review_done == false && (($passed_days >= 3 && $is_review_snoozed == false) || ($is_review_snoozed == true && $snoozed_before >= 7))) {
			$request_uri_raw = isset($_SERVER['REQUEST_URI']) ? sanitize_text_field(wp_unslash($_SERVER['REQUEST_URI'])) : '';
			$scheme = (wp_parse_url(sanitize_text_field($request_uri_raw), PHP_URL_QUERY)) ? '&' : '?';
			$url = esc_url_raw(sanitize_text_field($request_uri_raw) . $scheme);
			$nonce = wp_create_nonce('wgm_review_action');
			$dismiss_link = add_query_arg(
				array(
					'plugin' => 'gmap-embed',
					'dismiss' => true,
					// Use a unique action name for nonce
					'wgm_review_nonce' => $nonce,
				),
				$url
			);
			$later_link = add_query_arg(
				array(
					'plugin' => 'gmap-embed',
					'later' => true,
					'wgm_review_nonce' => $nonce
				),
				$url
			);
			?>
			<div class="gmap_embed_review_section notice notice-success">
				<?php //phpscs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_url(WGM_PLUGIN_URL . 'admin/assets/images/gmap_embed_logo.jpg'); ?>" width="60"
					style="float: left;margin: 9px 9px 0 5px !important" />
				<p>
					<?php
					echo wp_kses(
						sprintf(
							/* translators: %1$s: Plugin name */
							__("<span style='color:green;'>We hope you're enjoying using <b style='color:#007cba'>%1\$s</b> plugin. Could you please give us a BIG favour and give it a 5-star rating on WordPress to help us spread the word and boost our motivation!</span>", 'gmap-embed'),
							'Easy Map Builder'
						),
						array(
							'span' => array('style' => array()),
							'b' => array('style' => array()),
						)
					);
					?>
				</p>
				<ul>
					<li style="display: inline;margin-right:15px;"><a style="text-decoration: none"
							href="<?php echo esc_url('https://wpgooglemap.com/wp-review-forum?utm_source=wp_admin&utm_medium=admin_link&utm_campaign=review_notice'); ?>"
							target="_blank"><span class="dashicons dashicons-external"></span> Ok, you deserve it!</a></li>
					<li style="display: inline;margin-right:15px;"><a style="text-decoration: none"
							href="<?php echo esc_url($dismiss_link); ?>"><span class="dashicons dashicons-smiley"></span> I
							already did</a></li>
					<li style="display: inline;margin-right:15px;"><a style="text-decoration: none"
							href="<?php echo esc_url($later_link); ?>"><span class="dashicons dashicons-calendar-alt"></span>
							<?php esc_html_e('Maybe Later', 'gmap-embed'); ?></a></li>
					<li style="display: inline;margin-right:15px;"><a style="text-decoration: none"
							href="<?php echo esc_url('https://wpgooglemap.com/wp-support-forum?utm_source=wp_admin&utm_medium=admin_link&utm_campaign=review_notice'); ?>"
							target="_blank"><span class="dashicons dashicons-external"></span>
							<?php esc_html_e('I need help', 'gmap-embed'); ?></a></li>
					<li style="display: inline;margin-right:15px;"><a style="text-decoration: none"
							href="<?php echo esc_url($dismiss_link); ?>"><span class="dashicons dashicons-dismiss"></span>
							<?php esc_html_e('Never show again', 'gmap-embed'); ?></a></li>
				</ul>
			</div>
			<?php
		}
	}
}

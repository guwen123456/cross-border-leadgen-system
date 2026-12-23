shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_disabled, specular_schlick_ggx;

uniform vec4 shallow_color : source_color = vec4(0.27, 0.46, 0.44, 0.70);
uniform vec4 deep_color : source_color = vec4(0.07, 0.16, 0.20, 0.86);

void vertex() {
	VERTEX.y += sin(VERTEX.x * 0.28 + TIME * 0.9) * 0.07;
	VERTEX.y += cos(VERTEX.z * 0.22 + TIME * 0.7) * 0.05;
}

void fragment() {
	float wave = sin(UV.x * 28.0 + TIME * 0.8) * 0.5 + 0.5;
	wave *= cos(UV.y * 22.0 - TIME * 0.55) * 0.5 + 0.5;
	vec4 col = mix(deep_color, shallow_color, 0.35 + wave * 0.4);
	ALBEDO = col.rgb;
	ALPHA = col.a;
	ROUGHNESS = 0.06;
	METALLIC = 0.18;
	SPECULAR = 0.7;
}

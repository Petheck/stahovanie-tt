#!/bin/bash
cd "$(dirname "$0")/src"
python3 - <<'PY'
import json,glob
base='../../predmety in hands/'
profiles=[json.load(open(f)) for f in sorted(glob.glob(base+'*/profil.json'))]
hands='const HAND_PROFILES='+json.dumps(profiles)+';\n'+open(base+'rig.js').read()+open(base+'ruky.js').read()
shell=open('00_shell.html').read().replace('/*__INTRO__*/',open('intro.css').read())
shell=shell.replace('<!--__LOBBY__-->',open('intro.html').read()).replace('/*__ACCESS__*/',open('access.js').read())
js=''.join((hands if f=='@hands' else open(f).read().replace('export ', '') if f=='098zz_sport.mjs' else open(f).read())+'\n' for f in ['01_core.js','01b_lampgrid.js','02_world.js','03_base.js','03_airfield.js','03_campus.js','03_airport_detail.js','04_effects.js','05_character.js','06_vehicles.js','07_jet.js','08_heli.js','09_ai.js','10_game.js','095_models.js','096_extras.js','097z_perf.js','098_pdata.js','098_border.js','098_tdata.js','098_terr.js','098a_city.js','098b_piestany.js','098c_life.js','098d_plots.js','098e_police.js','098g_pbr.js','098h_infra.js','098i_weather.js','098j_profiles.js','098k_vegtex.js','098k_plantstex.js','098k_meshdata.js','098k_grove.js','098k_atlas.js','098k_veg.js','098l_border.js','098m_night.js','../../predmety/predmety.js','@hands','098o_gameplay.js','098p_facade.js','098q_damage.js','098r_bounds.mjs','098r_multiplayer.js','098r_ordnance.js','098s_clearance.js','098s_roads.js','098t_street.js','098u0_citybus.js','098u_bus.js','098v_bridges.js','098w_colliders.js','098x_shadows.js','098y_crash.js','098z_perf.js','098zz_phone.js','098zz_voice.js','098zz_surfaces.js','098zz_people_data.js','098zz_people.js','098zz_motion.js','098zz_pavement.js','098zz_school.js','098zz_shrubs.js','098zz_square.js','098zz_prior.js','098zz_prior_ext.js','098zz_prior_int.js','098zz_prior_lot.js','098zz_prior_life.js','098zz_fleet_packed.js','098zz_fleet.js','098zz_motor.js','098zz_station.js','098zz_centre.js','098zz_landmarks.js','098zz_aupark.js','098zz_hud2.js','098zz_hud3.js','098zz_mpweapons.js','098zz_sport.mjs','098zz_rides.js','098zz_v01.js','098zz_v01budovy.js','098zz_v01zilinska.js','098zz_occlusion.js','098zz_district.js','098zz_sounds.js','098zz_preload.js','99_start.js'])
import base64
shell=shell.replace('/*__STARTBG__*/', 'data:image/jpeg;base64,'+base64.b64encode(open('startbg.jpg','rb').read()).decode())
out=shell.replace('/*__JS__*/', js)
# fiktívne mesto Pieščany (podľa skutočných Piešťan)
for a,b in [('Piešťan','Pieščan'),('PIEŠŤAN','PIEŠČAN'),('piešťan','pieščan')]: out=out.replace(a,b)
open('../../index.html','w').write(out)
print(len(out.splitlines()), 'riadkov')
PY

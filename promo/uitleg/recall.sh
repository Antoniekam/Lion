#!/bin/sh
# neemt alle scènes op die nog geen klaar-markering hebben
cd /tmp/vid; export NODE_PATH=/opt/node22/lib/node_modules
pgrep -f "node serve.js" >/dev/null || (setsid nohup node serve.js >/dev/null 2>&1 &)
sleep 1
for s in i1_cubs o_outro i2_heir k_village a_intro m_dip l_season n_tips g_den d_rest h_realm b_move f_pride e_duel j_danger c_hunt; do [ -f out/ok_$s ] || echo $s; done | xargs -P 4 -I{} sh -c 'rm -rf out/f_{}; node rec.js {} out/f_{} 1 med > out/log_{}.txt 2>&1 && grep -q "{} done" out/log_{}.txt && touch out/ok_{}'
echo ALLDONE > out/done.txt

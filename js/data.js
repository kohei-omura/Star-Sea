// ゲームデータ定義（キャラ・敵・章・報酬）。ロジックは持たない。
export const APP_VERSION = '3.0.2';

export const ATTR = {
  fire:    { n: '火', col: '#ff6a5c', deep: '#8d1f2a', lite: '#ffc2a8' },
  water:   { n: '水', col: '#43b6ff', deep: '#0f4a9c', lite: '#bfeaff' },
  wind:    { n: '風', col: '#4fd68a', deep: '#0f6b4a', lite: '#c9ffd9' },
  thunder: { n: '雷', col: '#ffc832', deep: '#9a5a05', lite: '#fff0b0' },
  light:   { n: '光', col: '#ffeeb0', deep: '#a8803a', lite: '#fffbe8' },
  dark:    { n: '闇', col: '#a77bff', deep: '#3f1f86', lite: '#e0d0ff' },
};
export const ATTRS = Object.keys(ATTR);
// key は value に弱い（火は水に弱い）
export const WEAK = { fire: 'water', water: 'thunder', thunder: 'wind', wind: 'fire', light: 'dark', dark: 'light' };
export const affinity = (atk, def) => WEAK[def] === atk ? 1.5 : (WEAK[atk] === def && atk !== 'light' && atk !== 'dark') ? 0.6 : 1;

// ── スキル ──────────────────────────────
// eff: nuke 倍率 / heal 割合 / convert 個数 / row 最下段 / change 属性変換 / buff 攻撃 / guard 軽減 / delay 遅延 / time 操作延長
const c = (o) => o;
export const CHARS = [
  // ★5
  c({ id: 0, r: 5, name: 'セレーネ', title: '月詠みの聖女', type: 'F', at: 'light', role: 'heal',
    look: { style: 'long', hair: '#f6e7b8', tip: '#fff9e6', eye: '#7aa7ff', outfit: 'gown', c1: '#ffffff', c2: '#ffd97a', c3: '#a9b8ff', acc: ['tiara', 'moon'], weapon: 'staff' },
    sk: { n: '月華の祈り', need: 7, eff: [['heal', .5], ['change', 'dark']] }, ls: { n: '月光の加護', t: 'attr', at: ['light'], atk: 2.2, hp: 1.3 },
    prof: '星海の灯台で千年、星の歌を聴き続けてきた聖女。夜がこわい子には、内緒で月を少しだけ近づけてくれる。',
    lines: ['あなたの願い、星に届けましょう。', '今夜の星は、すこしおしゃべりですね。', '手を。……冷えていますよ。', 'あなたの隣にいると、夜が怖くなくなるの。'] }),
  c({ id: 1, r: 5, name: 'ノクス', title: '宵闇の剣士', type: 'M', at: 'dark', role: 'atk',
    look: { style: 'short', hair: '#2b2a42', tip: '#5a55a0', eye: '#c79bff', outfit: 'knight', c1: '#1d1b30', c2: '#ffd97a', c3: '#5b2f9e', acc: ['cape'], weapon: 'sword', cool: 1 },
    sk: { n: '宵闇終焉', need: 8, eff: [['nuke', 22], ['delay', 1]] }, ls: { n: '夜の誓約', t: 'combo', n: 5, atk: 2.6, hp: 1 },
    prof: 'かつて星を斬った男。その罪を数えながら、いまは残った星を守るために剣を振るう。甘いものが好きなのは秘密。',
    lines: ['……闇は、俺が断つ。', '背中は任せろ。', '……見すぎだ。', 'お前のためなら、夜の果てまで剣を振るう。'] }),
  c({ id: 2, r: 5, name: 'アウローラ', title: '暁の歌姫', type: 'F', at: 'fire', role: 'atk',
    look: { style: 'wavy', hair: '#ff8a5b', tip: '#ffd18a', eye: '#ff7a4d', outfit: 'idol', c1: '#ff5f6d', c2: '#ffd97a', c3: '#fff1e0', acc: ['flower'], weapon: null },
    sk: { n: '暁光焔舞', need: 6, eff: [['convert', 7], ['buff', 1.4, 1]] }, ls: { n: '夜明けの喝采', t: 'attr', at: ['fire'], atk: 2.4, hp: 1.15 },
    prof: '夜明けを呼ぶ歌を持つ歌姫。百の町を巡っても、最前列でいちばん下手に手拍子をする人のことを覚えている。',
    lines: ['夜明けは、いつだって希望よ。', 'ねえ、次の曲はなにがいい？', 'ちゃんと寝た？ 声でわかるんだから。', 'あなたと見る朝日が、世界で一番きれい。'] }),
  c({ id: 3, r: 5, name: 'レオン', title: '白銀の盾騎士', type: 'M', at: 'light', role: 'tank',
    look: { style: 'short', hair: '#e8ebf7', tip: '#ffffff', eye: '#4f8be0', outfit: 'knight', c1: '#f1f4ff', c2: '#d7b45a', c3: '#4169c8', acc: ['cape'], weapon: 'sword' },
    sk: { n: '白銀剣聖', need: 7, eff: [['row'], ['guard', .5, 2]] }, ls: { n: '白銀の誓い', t: 'all', atk: 1.5, hp: 1.6 },
    prof: '滅びた王国の最後の騎士。守れなかった名前を鎧の内側に刻み、もう一人も増やさないと決めている。',
    lines: ['君を守る盾になろう。', '疲れたなら、少し休もう。', '鎧の手入れ、手伝ってくれるのかい？', '君の笑顔が、俺の勝利条件だ。'] }),
  c({ id: 20, r: 5, name: 'ティアマリア', title: '潮騒の姫巫女', type: 'F', at: 'water', role: 'heal',
    look: { style: 'wavy', hair: '#4e8fe0', tip: '#a8f0ff', eye: '#1fb8d8', outfit: 'gown', c1: '#e9fbff', c2: '#ffd9a0', c3: '#2f7fd6', acc: ['shell', 'halo'], weapon: 'staff' },
    sk: { n: '満ち潮の抱擁', need: 6, eff: [['heal', .35], ['convert', 6]] }, ls: { n: '海の調べ', t: 'attr', at: ['water'], atk: 2.3, hp: 1.25 },
    prof: '海の底の神殿で潮の満ち引きを司る姫巫女。はじめて見た地上の雨に、海が帰ってきたと泣いた。',
    lines: ['潮が、あなたを呼んでいました。', '波の音、耳をすませば聞こえますか？', '陸の甘味は罪深いですね……。', '満ち潮のように、あなたへ心が寄せていくの。'] }),
  c({ id: 21, r: 5, name: 'シルフィア', title: '翠風の弓姫', type: 'F', at: 'wind', role: 'atk',
    look: { style: 'pony', hair: '#8fe3b0', tip: '#eafff0', eye: '#19a974', outfit: 'frill', c1: '#f3fff6', c2: '#e9c46a', c3: '#2fa36b', acc: ['leaf', 'elf'], weapon: 'bow', cool: .5 },
    sk: { n: '千里翠箭', need: 7, eff: [['nuke', 16], ['time', 3, 2]] }, ls: { n: '風読みの眼', t: 'attr', at: ['wind'], atk: 2.4, hp: 1.15 },
    prof: '一矢で風の向きを変える森の弓姫。凛として見えるが、寝起きの髪だけは誰にも見せたことがない。',
    lines: ['風は、もう読めています。', 'こちらを。……いえ、なんでもありません。', '木の実、半分こにしましょう。', '私の矢は外れません。あなたへの想いも。'] }),
  c({ id: 22, r: 5, name: 'イヅナ', title: '雷霆の狐姫', type: 'F', at: 'thunder', role: 'atk',
    look: { style: 'long', hair: '#33283f', tip: '#ffc94a', eye: '#ffb300', outfit: 'kimono', c1: '#2c2140', c2: '#ffcf4a', c3: '#d8433b', acc: ['fox', 'foxtail'], weapon: 'sword', cool: .6 },
    sk: { n: '紫電千鳥', need: 7, eff: [['change', 'wind'], ['buff', 1.6, 1]] }, ls: { n: '雷狐の舞', t: 'combo', n: 4, atk: 2.2, hp: 1.1 },
    prof: '雷を尾に宿す狐の姫。退屈が嫌いで、気に入った相手の肩にだけ小さな静電気を落とす。',
    lines: ['ふふ、しびれたかのう？', 'わらわを退屈させるでないぞ。', '尾は触るな。……少しだけじゃぞ。', 'そなたの隣は、雷より胸が騒ぐ。'] }),
  c({ id: 23, r: 5, name: 'ルナリア', title: '放課後の月', type: 'F', at: 'dark', role: 'sup',
    look: { style: 'long', hair: '#ead2b8', tip: '#f7b8d8', eye: '#8a5cf0', outfit: 'uniform', c1: '#fdfdff', c2: '#a77bff', c3: '#2f2f55', acc: ['ribbon', 'moonpin'], weapon: null },
    sk: { n: 'ムーンライト・ハグ', need: 6, eff: [['change', 'light'], ['guard', .35, 2]] }, ls: { n: '月下のきらめき', t: 'attr', at: ['dark'], atk: 2.2, hp: 1.35 },
    prof: '見た目は華やか、文字は達筆、約束の五分前には必ずいる。月の化身だと打ち明けても、誰も本気にしてくれない。',
    lines: ['やっほ、待ってたよ。', 'えへ、髪ちょっと巻いてみた。気づいた？', 'ちゃんとごはん食べてる？ はい、あーん。', '月ってね、ずっと同じ人を見てるんだよ。'] }),
  // ★4
  c({ id: 4, r: 4, name: 'リリエル', title: '白翼の見習い天使', type: 'F', at: 'light', role: 'heal',
    look: { style: 'bob', hair: '#fff0d0', tip: '#ffffff', eye: '#f0a030', outfit: 'frill', c1: '#ffffff', c2: '#ffe08a', c3: '#bcd4ff', acc: ['halo', 'wings'], weapon: null },
    sk: { n: '白翼の加護', need: 6, eff: [['heal', .4]] }, ls: { n: '天使の微笑', t: 'heart', atk: 1.6, hp: 1.3 },
    prof: '飛行試験に七回落ちた見習い天使。落ちるたび、誰かの上に落ちてその人を助けている。',
    lines: ['あなたを、守りたいの。', 'と、飛べます！ 今日はきっと！', '羽、ふわふわですよ？', '翼で、あなたを包んであげる。'] }),
  c({ id: 5, r: 4, name: 'フウカ', title: '花嵐の踊り子', type: 'F', at: 'wind', role: 'sup',
    look: { style: 'twin', hair: '#ff9ec0', tip: '#ffe0ec', eye: '#3fc27c', outfit: 'kimono', c1: '#ffd3e2', c2: '#58c98a', c3: '#ff7fae', acc: ['flower'], weapon: null },
    sk: { n: '花嵐の舞', need: 5, eff: [['convert', 5]] }, ls: { n: '花びらの輪舞', t: 'attr', at: ['wind'], atk: 1.8, hp: 1.1 },
    prof: '踊ると花が咲く踊り子。足跡の花畑をたどれば、彼女がどこで転んだかまで分かってしまう。',
    lines: ['風に乗って、どこまでも。', '見て見て、新しい振り付け！', 'お花、髪につけてあげるね。', 'あなたと一緒なら、どんな遠くも怖くない。'] }),
  c({ id: 6, r: 4, name: 'ライカ', title: '紫電の配達人', type: 'F', at: 'thunder', role: 'atk',
    look: { style: 'twin', hair: '#ffd84a', tip: '#fff6c0', eye: '#ff8f1f', outfit: 'idol', c1: '#2e3350', c2: '#ffcf33', c3: '#ff8b3d', acc: ['phones'], weapon: null, cool: .5 },
    sk: { n: '紫電一閃', need: 6, eff: [['row'], ['time', 2, 1]] }, ls: { n: 'トップギア', t: 'attr', at: ['thunder'], atk: 1.8, hp: 1.1 },
    prof: '星海最速の配達人。遅刻はしたことがない。早く着きすぎて、差出人より先に届けたことはある。',
    lines: ['遅れないで、ついてきて。', '三秒で戻る！ ……ほらね。', '荷物？ ううん、会いにきただけ。', 'あなたの速さ、わたしが超えてみせる！'] }),
  c({ id: 7, r: 4, name: 'シエル', title: '蒼氷の令嬢', type: 'F', at: 'water', role: 'tank',
    look: { style: 'long', hair: '#9ed8ff', tip: '#f0fbff', eye: '#3a7be0', outfit: 'gown', c1: '#d9efff', c2: '#ffffff', c3: '#5b8fe0', acc: ['snow'], weapon: null, cool: .8 },
    sk: { n: '蒼氷の楯', need: 6, eff: [['guard', .5, 3]] }, ls: { n: '氷の矜持', t: 'attr', at: ['water'], atk: 1.7, hp: 1.3 },
    prof: '触れたものを凍らせてしまう令嬢。手袋の下で、いつか誰かと手をつなぐ練習をしている。',
    lines: ['冷たく見える？……ほんとは優しいの。', '紅茶がアイスティーになりましたわ。', '近い、です。溶けます。', 'あなたの前では、氷も溶けてしまう。'] }),
  c({ id: 8, r: 4, name: 'ガレオ', title: '獄炎の傭兵', type: 'M', at: 'fire', role: 'atk',
    look: { style: 'spiky', hair: '#5a2b2b', tip: '#ff7a3a', eye: '#ff6a2a', outfit: 'knight', c1: '#a83232', c2: '#ffc65a', c3: '#3a1f24', acc: ['cape'], weapon: 'sword', cool: .8 },
    sk: { n: '獄炎一閃', need: 7, eff: [['nuke', 15]] }, ls: { n: '焔の号令', t: 'attr', at: ['fire'], atk: 1.8, hp: 1.1 },
    prof: '報酬は後払い主義の傭兵。払えない村の仕事ばかり引き受け、仲間に帳簿を叱られている。',
    lines: ['この炎、見せてやる。', '飯だ。食わなきゃ勝てねえ。', 'ははっ、いい面構えだ。', 'お前の道は、俺が燃やして拓く。'] }),
  c({ id: 9, r: 4, name: 'ニーナ', title: '夢渡りの魔女', type: 'F', at: 'dark', role: 'sup',
    look: { style: 'wavy', hair: '#9a6bd0', tip: '#e6b8ff', eye: '#ff6fb0', outfit: 'robe', c1: '#4b2f8a', c2: '#ffcf6a', c3: '#241748', acc: ['witch'], weapon: 'staff' },
    sk: { n: '夢幻の帳', need: 6, eff: [['delay', 2]] }, ls: { n: '夢見の香', t: 'attr', at: ['dark'], atk: 1.8, hp: 1.1 },
    prof: '人の夢を散歩する魔女。悪夢を見つけると、こっそり猫の夢に差し替えて帰る。',
    lines: ['いい夢、見せてあげる。', 'ふぁ……おはよう。まだ夜？', '昨日の夢、わたし出てたでしょ。', 'あなたの夢に、ずっと住んでいたいな。'] }),
  // ★3
  c({ id: 10, r: 3, name: 'ハナ', title: 'そよ風の薬草師', type: 'F', at: 'wind', role: 'sup',
    look: { style: 'bob', hair: '#7fd694', tip: '#d8ffdf', eye: '#2fa35f', outfit: 'frill', c1: '#f6fff2', c2: '#8fd07a', c3: '#5aa36a', acc: ['flower'], weapon: null },
    sk: { n: 'そよ風の調合', need: 5, eff: [['convert', 4]] }, ls: { n: '森の息吹', t: 'attr', at: ['wind'], atk: 1.5, hp: 1.1 },
    prof: '森の薬草師。苦い薬ほど効くと信じていて、患者はみんな治るより先に走って逃げる。',
    lines: ['えへへ、よろしくね。', 'お薬、甘くしてみました！ ……たぶん。', 'いい風だね。', 'あなたといると、自然と笑っちゃう。'] }),
  c({ id: 11, r: 3, name: 'ミオ', title: '波音の少女', type: 'F', at: 'water', role: 'heal',
    look: { style: 'twin', hair: '#5cc8d8', tip: '#d0fbff', eye: '#1f8fd0', outfit: 'uniform', c1: '#ffffff', c2: '#3aa0e0', c3: '#2a5fa8', acc: ['shell'], weapon: null },
    sk: { n: '波紋の癒し', need: 5, eff: [['heal', .3]] }, ls: { n: 'さざ波', t: 'attr', at: ['water'], atk: 1.5, hp: 1.1 },
    prof: '港町の灯台守の娘。ひろった貝殻には、ひとつずつ名前と誕生日がついている。',
    lines: ['海、見に行こうよ。', 'この貝はね、ポチっていうの。', '潮のにおい、すき？', 'あなたと見た海、ずっと忘れない。'] }),
  c({ id: 12, r: 3, name: 'アカネ', title: '灯火の見習い', type: 'F', at: 'fire', role: 'atk',
    look: { style: 'pony', hair: '#e0533f', tip: '#ffb07a', eye: '#e8622a', outfit: 'kimono', c1: '#fff0e2', c2: '#ff9a3d', c3: '#d6453a', acc: ['ribbon'], weapon: null, cool: .3 },
    sk: { n: '火の粉舞', need: 6, eff: [['nuke', 9]] }, ls: { n: '灯火', t: 'attr', at: ['fire'], atk: 1.5, hp: 1.1 },
    prof: '提灯屋の一人娘。迷った人を家まで送るのが得意で、帰り道に自分が迷う。',
    lines: ['あったかいの、好き。', '暗い道は、アタシにまかせて！', 'おなかすいた〜。', 'あなたの手、あったかいね。'] }),
  c({ id: 13, r: 3, name: 'ソラ', title: '陽だまりの写真家', type: 'F', at: 'light', role: 'sup',
    look: { style: 'short_f', hair: '#ffe08f', tip: '#fffbe0', eye: '#58a6ff', outfit: 'uniform', c1: '#fffdf2', c2: '#ffb84a', c3: '#6a86c8', acc: ['beret'], weapon: null },
    sk: { n: '陽だまり', need: 6, eff: [['time', 3, 2]] }, ls: { n: 'ひなたの時間', t: 'all', atk: 1.25, hp: 1.25 },
    prof: '空ばかり撮る写真家。一枚だけ、空じゃない写真を大切に持ち歩いているらしい。',
    lines: ['今日も、いい天気。', 'はい、チーズ！', '雲の形、クジラに見えない？', 'あなたが、わたしの晴れ間だよ。'] }),
  c({ id: 14, r: 3, name: 'ゼン', title: '雷影の忍', type: 'M', at: 'thunder', role: 'atk',
    look: { style: 'spiky', hair: '#2e4468', tip: '#7fa0e0', eye: '#ffd24a', outfit: 'kimono', c1: '#24304e', c2: '#ffd24a', c3: '#141a30', acc: ['scarf'], weapon: 'sword', cool: 1 },
    sk: { n: '雷光残影', need: 6, eff: [['row']] }, ls: { n: '影走り', t: 'attr', at: ['thunder'], atk: 1.5, hp: 1.1 },
    prof: '無口な忍。気配を消しすぎて、集合写真のほとんどで「欠席」扱いになっている。',
    lines: ['……油断するな。', '……いた。最初から、いた。', '……茶だ。飲め。', 'お前の背中は、俺が守る。'] }),
  c({ id: 15, r: 3, name: 'ニャル', title: '影縫いの黒猫', type: 'cat', at: 'dark', role: 'atk',
    look: { hair: '#3a3650', tip: '#5b5480', eye: '#ffd24a', c2: '#ffd97a' },
    sk: { n: '影縫い', need: 5, eff: [['delay', 1]] }, ls: { n: '猫の気まぐれ', t: 'attr', at: ['dark'], atk: 1.5, hp: 1.1 },
    prof: '影の中で昼寝する黒猫。九つの命のうち、三つは高い棚から降りるのに使った。',
    lines: ['……なーお。なでて、いいよ。', 'にゃ。おなか、すいた。', '……ぐるる。', 'ごろごろ……君のそばが一番だにゃ。'] }),
  c({ id: 16, r: 3, name: 'ステラ', title: '願い星のかけら', type: 'star', at: 'light', role: 'heal',
    look: { hair: '#ffd458', tip: '#fff2b0', eye: '#4a3a20', c2: '#ff9e7a' },
    sk: { n: '願い星', need: 5, eff: [['heal', .25]] }, ls: { n: 'きらきらの導き', t: 'attr', at: ['light'], atk: 1.5, hp: 1.1 },
    prof: '空から落ちてきた小さな星。あなたを最初に見つけた、旅の案内役。',
    lines: ['きらきら〜、願いごとは？', 'オラクル、こっちこっち！', 'ボク、落ちたんじゃなくて着地だよ！', '君の願い、ぜんぶ叶えてあげる☆'] }),
  c({ id: 17, r: 3, name: 'プル', title: 'ぷるぷる海しずく', type: 'slime', at: 'water', role: 'tank',
    look: { hair: '#4fc0ff', tip: '#bfeeff', eye: '#123a63', c2: '#ffffff' },
    sk: { n: 'ぷるんバリア', need: 5, eff: [['guard', .35, 2]] }, ls: { n: 'ぷるぷるボディ', t: 'all', atk: 1.1, hp: 1.4 },
    prof: '海のしずくが寝ぼけて生まれた。つつくと喜ぶが、三回目でちょっと怒る。',
    lines: ['ぷるるん♪', 'ぷ？', 'ぷるー……（ねむい）', 'ぷにぷに……君のこと、大好きぷる。'] }),
  c({ id: 18, r: 3, name: 'ピヨ', title: '若葉のひな鳥', type: 'bird', at: 'wind', role: 'atk',
    look: { hair: '#86e08f', tip: '#dcffd0', eye: '#23402a', c2: '#ffb03a' },
    sk: { n: '羽ばたき', need: 5, eff: [['row']] }, ls: { n: 'はじめての空', t: 'attr', at: ['wind'], atk: 1.5, hp: 1.1 },
    prof: '伝説の霊鳥の卵から出てきた、ふつうのひな鳥。本人は伝説のつもりでいる。',
    lines: ['ぴよっ！', 'ぴーよぴよ！（えへん）', 'ぴ……zzz', 'ぴよぴよ♪ いつも一緒に飛ぼうね。'] }),
  c({ id: 19, r: 3, name: 'クロネ', title: '宵の手招き', type: 'F', at: 'dark', role: 'sup',
    look: { style: 'bob', hair: '#34304e', tip: '#7a6bc0', eye: '#e05a8a', outfit: 'frill', c1: '#3c2c62', c2: '#c9a6ff', c3: '#1f1838', acc: ['catears'], weapon: null, cool: .4 },
    sk: { n: '宵の手招き', need: 6, eff: [['nuke', 8], ['heal', .1]] }, ls: { n: '夜のささやき', t: 'attr', at: ['dark'], atk: 1.5, hp: 1.1 },
    prof: '夜の古書店の店番。お客が来ない夜は、本の中の人とおしゃべりをしている。',
    lines: ['……そばに、いて。', 'この本、あなたに似合う。', '……猫じゃ、ないよ？', 'あなたの影に、隠れていたいの。'] }),
];
const CMAP = new Map(CHARS.map(x => [x.id, x]));
export const charById = (id) => CMAP.get(+id);

export const ROLE = { atk: '攻撃', heal: '回復', tank: '防御', sup: '支援' };
const BASE = { 5: { hp: 420, atk: 118, rcv: 62 }, 4: { hp: 340, atk: 94, rcv: 50 }, 3: { hp: 270, atk: 74, rcv: 40 } };
const RMOD = { atk: [.92, 1.18, .7], heal: [1, .9, 1.6], tank: [1.4, .86, .9], sup: [1.05, 1, 1.1] };
export const LV_CAP = (lb) => 50 + lb * 6;           // 限界突破 0〜5 → Lv50〜80
export function statsOf(ch, own) {
  const lv = own?.lv || 1, lb = own?.lb || 0, tr = own?.tr || 0, bond = own?.bond || 0;
  const k = (1 + (lv - 1) * .085) * (1 + lb * .06) * (1 + tr * .01) * (1 + bond * .01);
  const b = BASE[ch.r], m = RMOD[ch.role];
  const hp = Math.round(b.hp * m[0] * k), atk = Math.round(b.atk * m[1] * k), rcv = Math.round(b.rcv * m[2] * k);
  return { hp, atk, rcv, pow: Math.round(hp / 4 + atk * 2 + rcv * 1.5) };
}
export const lvCost = (lv) => ({ coin: Math.round(60 * Math.pow(lv, 1.42)), dust: Math.round(4 * Math.pow(lv, 1.18)) });

export function effText(e, at) {
  const a = ATTR[at].n;
  switch (e[0]) {
    case 'nuke': return `敵に攻撃力×${e[1]}の${a}ダメージ`;
    case 'heal': return `HPを${Math.round(e[1] * 100)}%回復`;
    case 'convert': return `ランダムな星${e[1]}個を${a}に変える`;
    case 'row': return `最下段を${a}に変える`;
    case 'change': return `${ATTR[e[1]].n}の星をすべて${a}に変える（無ければランダム5個）`;
    case 'buff': return `${e[2]}ターン、攻撃力${e[1]}倍`;
    case 'guard': return `${e[2]}ターン、受けるダメージ${Math.round(e[1] * 100)}%減`;
    case 'delay': return `敵の攻撃を${e[1]}ターン遅らせる`;
    case 'time': return `${e[2]}ターン、操作時間+${e[1]}秒`;
  }
  return '';
}
export const skText = (ch) => ch.sk.eff.map(e => effText(e, ch.at)).join('。');
export function lsText(ls) {
  const hp = ls.hp > 1 ? `、HP${ls.hp}倍` : '';
  if (ls.t === 'attr') return `${ls.at.map(a => ATTR[a].n).join('・')}属性の攻撃力${ls.atk}倍${hp}`;
  if (ls.t === 'combo') return `${ls.n}コンボ以上で攻撃力${ls.atk}倍${hp}`;
  if (ls.t === 'heart') return `ハートを消すと攻撃力${ls.atk}倍${hp}`;
  return `全員の攻撃力${ls.atk}倍${hp}`;
}

// ── 章とステージ ─────────────────────────
export const CHAPTERS = [
  { id: 1, name: '風哭きの浮島', at: 'wind', env: 'wind', mobs: ['mush', 'bat', 'jelly'], mid: 'golem', boss: 'bat', bossName: '嵐翼ヴェルガ', names: ['はじまりの草原', '風車の丘', '迷い羽の谷', '門番の石像', '雲の吊り橋', '鳴かない森', '嵐の入り口', '風哭きの頂'] },
  { id: 2, name: '紅蓮の火口', at: 'fire', env: 'fire', mobs: ['mush', 'golem', 'bat'], mid: 'knight', boss: 'dragon', bossName: '炎竜イグナード', names: ['灰の街道', '燃える市場', '熔岩の川', '焼けた騎士', '赤い洞窟', '火の粉の階段', '竜の寝息', '紅蓮の火口'] },
  { id: 3, name: '蒼き潮の神殿', at: 'water', env: 'water', mobs: ['jelly', 'spirit', 'mush'], mid: 'golem', boss: 'serpent', bossName: '海蛇リヴァイエ', names: ['引き潮の浜', '珊瑚の回廊', '泡の庭', '沈んだ番人', '歌う海溝', '真珠の間', '渦の祭壇', '蒼き潮の神殿'] },
  { id: 4, name: '雷鳴の機塔', at: 'thunder', env: 'thunder', mobs: ['golem', 'spirit', 'bat'], mid: 'knight', boss: 'golem', bossName: '機神トールム', names: ['錆びた改札', '歯車の街', '帯電の廊下', '自動騎士', '無人の管制室', '避雷針の森', '塔の心臓', '雷鳴の機塔'] },
  { id: 5, name: '宵闇の星廟', at: 'dark', env: 'dark', mobs: ['spirit', 'knight', 'jelly'], mid: 'reaper', boss: 'reaper', bossName: '葬星のモルス', names: ['名もなき墓標', '黒い花畑', '忘却の橋', '灯りを刈る者', '逆さの回廊', '泣く鐘楼', '最後の灯', '宵闇の星廟'] },
  { id: 6, name: '星海の果て', at: 'light', env: 'light', mobs: ['spirit', 'knight', 'dragon'], mid: 'serpent', boss: 'eater', bossName: '星喰いアステリオン', names: ['光の渚', '星屑の砂漠', '時の止まる丘', '白き大蛇', '願いの墓場', '星の胎内', '最後の星座', '星海の果て'] },
];
export const MOB_NAMES = { mush: 'ほしだけ', bat: 'よいこうもり', jelly: 'ただよいクラゲ', golem: '石くれゴーレム', spirit: '結晶の精', knight: 'うつろの騎士', dragon: '幼き竜', reaper: '灯刈り', serpent: '白き大蛇', eater: '星喰い' };
// 敵の強さの曲線（n=通し番号）。tests/balance.mjs で勝率を確認して調整する
export const hpAt = (n) => 1750 * Math.pow(1.05, n) * (1 + n * .008) * (n >= 8 ? 1.3 : 1), atAt = (n) => 205 * Math.pow(1.038, n) * (n >= 8 ? 1.3 : 1);
export const STAGES = [];
CHAPTERS.forEach((ch, ci) => ch.names.forEach((nm, si) => {
  const n = ci * 8 + si;                                  // 通し番号 0..47
  const boss = si === 7, mid = si === 3;
  const hpB = hpAt(n), atB = atAt(n) * (n < 3 ? .6 : 1);
  const waves = [];
  const wn = boss ? 3 : si === 0 && ci === 0 ? 2 : mid ? 2 : 2 + (si > 4 ? 1 : 0);
  for (let w = 0; w < wn; w++) {
    const last = w === wn - 1, isB = last && (boss || mid);
    const kind = isB ? (boss ? ch.boss : ch.mid) : ch.mobs[(si + w) % ch.mobs.length];
    const at = isB || w % 2 === 0 ? ch.at : ['wind', 'fire', 'water', 'thunder', 'dark', 'light'][(n + w * 2) % 6];
    const k = isB ? (boss ? 3.4 : 2.1) : 1;
    const gim = [];
    if (isB && boss) { gim.push(['junk', 2 + Math.min(3, ci)]); if (ci >= 1) gim.push(['rage', 1.5]); if (ci >= 2) gim.push(['barrier', 3 + (ci >= 4 ? 1 : 0)]); if (ci >= 3) gim.push(['regen', .06]); }
    else if (mid && isB) { if (ci >= 1) gim.push(['junk', 2]); if (ci >= 3) gim.push(['barrier', 3]); }
    waves.push({ kind, at, boss: isB, big: isB && boss, name: isB && boss ? ch.bossName : isB ? '強敵・' + MOB_NAMES[kind] : MOB_NAMES[kind], hp: Math.round(hpB * k), atk: Math.round(atB * (isB ? 1.55 : 1)), cd: isB ? 2 : 2 + ((n + w) % 2), gim });
  }
  STAGES.push({ id: n, ch: ci, no: `${ci + 1}-${si + 1}`, name: nm, env: ch.env, waves, boss, mid,
    par: wn * 3 + (boss ? 5 : mid ? 3 : 1), combo: Math.min(7, 4 + Math.floor(n / 12)), rec: Math.round(700 * Math.pow(1.062, n)),
    reward: { gem: boss ? 300 : mid ? 100 : 50, coin: Math.round(400 * Math.pow(1.085, n)), dust: Math.round(26 * Math.pow(1.068, n)) } });
}));

// 曜日ダンジョン（日〜土）
export const DAILY = [
  { at: 'light', n: '光の日曜' }, { at: 'dark', n: '月影の月曜' }, { at: 'fire', n: '炎の火曜' }, { at: 'water', n: '流水の水曜' }, { at: 'wind', n: '若葉の木曜' }, { at: 'thunder', n: '黄金の金曜' }, { at: 'dark', n: '深淵の土曜' },
];
export function dailyStage(tier, day) {
  const d = DAILY[day], n = [4, 18, 34][tier], kinds = ['spirit', 'jelly', 'golem'];
  return { id: 'd' + tier, daily: tier, no: ['初級', '中級', '上級'][tier], name: d.n, env: d.at, par: 9, combo: 5, rec: Math.round(700 * Math.pow(1.062, n)),
    waves: [0, 1, 2].map(w => ({ kind: kinds[w], at: d.at, boss: w === 2, name: w === 2 ? '宝守・' + MOB_NAMES[kinds[w]] : MOB_NAMES[kinds[w]], hp: Math.round(hpAt(n) * (w === 2 ? 1.8 : .8)), atk: Math.round(atAt(n) * (w === 2 ? 1.3 : .9)), cd: 2, gim: [] })),
    reward: { gem: 0, coin: [2500, 9000, 26000][tier], dust: [160, 520, 1400][tier] } };
}
// 星塔（無限に続く）
export function towerStage(f) {
  const kinds = ['mush', 'bat', 'jelly', 'golem', 'spirit', 'knight', 'reaper', 'dragon', 'serpent'];
  const n = f * 1.12, at = ATTRS[(f * 5 + 1) % 6], boss = f % 5 === 0;
  const gim = []; if (boss) gim.push(['junk', 2 + Math.min(4, Math.floor(f / 10))]); if (f >= 10 && boss) gim.push(['barrier', f >= 40 ? 5 : f >= 25 ? 4 : 3]); if (f >= 15 && f % 3 === 0) gim.push(['rage', 1.5]);
  return { id: 't' + f, tower: f, no: f + 'F', name: boss ? '番人の間' : '星の階', env: ['wind', 'fire', 'water', 'thunder', 'dark', 'light'][Math.floor((f - 1) / 5) % 6], par: 6, combo: 5, rec: Math.round(700 * Math.pow(1.062, n)),
    waves: [{ kind: boss && f % 25 === 0 ? 'eater' : kinds[(f * 3) % kinds.length], at, boss, big: f % 25 === 0, name: boss ? `${f}階の番人` : MOB_NAMES[kinds[(f * 3) % kinds.length]], hp: Math.round(hpAt(n) * 1.25 * (boss ? 1.9 : 1)), atk: Math.round(atAt(n) * 1.06 * (boss ? 1.35 : 1)), cd: 2, gim }],
    reward: { gem: boss ? 150 : 30, coin: Math.round(500 * Math.pow(1.07, f)), dust: Math.round(30 * Math.pow(1.055, f)) } };
}

// ── 召喚 ─────────────────────────────
export const GACHA = { cost: 100, r5: 3, r4: 17, pity: 60, pickup: .5 };
export const BANNERS = [
  { id: 'luna', name: '月下のランデヴー', pick: [23, 0], at: 'dark' },
  { id: 'fox', name: '雷狐の宴', pick: [22, 2], at: 'thunder' },
  { id: 'sea', name: '潮騒の誓い', pick: [20, 3], at: 'water' },
  { id: 'wind', name: '翠風の旅立ち', pick: [21, 1], at: 'wind' },
];

export const LOGIN = [{ gem: 200 }, { coin: 3000 }, { gem: 200 }, { dust: 200 }, { gem: 300 }, { coin: 8000 }, { gem: 1000 }];
export const DAILIES = [
  { k: 'login', n: 'ログインする', t: 1, gem: 20 }, { k: 'win', n: 'バトルに3回勝つ', t: 3, gem: 40 }, { k: 'combo', n: '合計50コンボする', t: 50, gem: 30 },
  { k: 'lvup', n: '仲間を3回強化する', t: 3, gem: 30 }, { k: 'play', n: '進軍か育成を1回遊ぶ', t: 1, gem: 40 }, { k: 'fortune', n: '星占いをする', t: 1, gem: 20 },
];
export const ACHIEVE = [
  { k: 'stage', n: 'ストーリーをクリア', steps: [4, 8, 16, 24, 32, 40, 48], gem: [200, 300, 300, 300, 400, 400, 1000], u: 'ステージ' },
  { k: 'stars', n: '星の証を集める', steps: [10, 30, 60, 100, 144], gem: [100, 200, 300, 500, 1000], u: '個' },
  { k: 'chars', n: '仲間を集める', steps: [6, 10, 15, 20, 24], gem: [100, 200, 300, 500, 1000], u: '人' },
  { k: 'tower', n: '星塔を登る', steps: [5, 10, 20, 30, 50], gem: [100, 200, 300, 500, 1000], u: '階' },
  { k: 'maxCombo', n: '1ターンの最大コンボ', steps: [5, 7, 10, 13], gem: [100, 200, 300, 500], u: 'コンボ' },
  { k: 'march', n: '進軍で撃破', steps: [100, 500, 2000, 6000], gem: [100, 200, 300, 500], u: '体' },
  { k: 'maxLv', n: '仲間の最高レベル', steps: [10, 20, 40, 60, 80], gem: [100, 150, 200, 300, 500], u: 'Lv' },
];

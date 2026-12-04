import { CastRoleId, StoryCastProfile, StoryDialogueLine } from './types';

export interface MissionStoryScript {
  introLines: StoryDialogueLine[];
  outroLines: StoryDialogueLine[];
}

export const STORY_CAST: Record<CastRoleId, StoryCastProfile> = {
  kotaro: {
    id: 'kotaro',
    name: '関 航太郎',
    codename: 'KESTREL-01',
    relationLabel: '主人公 · 特務潜入官',
    tintHex: 0x1e293b,
    accentColor: '#38bdf8',
    bio: '元・研究学園治安局の極秘潜入官。上司・九条の直轄チームとして世界規模の秘密資金ルートを追う。',
  },
  yuri: {
    id: 'yuri',
    name: '黒澤 ユリ',
    codename: 'VIPER-02',
    relationLabel: '主人公 · 相棒',
    tintHex: 0x9f1239,
    accentColor: '#fb7185',
    bio: '航太郎の相棒で暗号・突破戦のプロ。司令部からの指示に潜む矛盾に誰よりも早く気づく。',
  },
  kujo: {
    id: 'kujo',
    name: '九条 誠二',
    codename: 'OVERLORD',
    relationLabel: '上司 · 特務統括司令官',
    tintHex: 0x0f172a,
    accentColor: '#f59e0b',
    bio: '第0特務司令部の統括官。冷徹な判断で世界12カ国の極秘作戦を指揮するが、その署名には暗い影がある。',
  },
  kiryu: {
    id: 'kiryu',
    name: '桐生 蓮',
    codename: 'WOLF-03',
    relationLabel: '同僚 · 先任工作員',
    tintHex: 0x0f766e,
    accentColor: '#2dd4bf',
    bio: '航太郎と同期のベテラン現地工作員。欧州・中東の現場を単独で渡り歩き、内部の裏切り者を追う。',
  },
  mochizuki: {
    id: 'mochizuki',
    name: '望月 隼人',
    codename: 'ROOKIE-04',
    relationLabel: '後輩 · 暗号分析官',
    tintHex: 0x2563eb,
    accentColor: '#60a5fa',
    bio: '特務班に配属されたばかりの後輩オペレーター。衛星ログ解析を担い、先輩2人を慕い命懸けで支援する。',
  },
};

export const STORY_SCRIPTS: Record<string, MissionStoryScript> = {
  m1_tx_mart: {
    introLines: [
      {
        speakerId: 'kujo',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'calm',
        gesture: 'radio',
        text: '【暗号無線】関、黒澤。今夜から極秘作戦「エクリプス・ソヴリン」を開始する。まずTXマート裏金庫から正体不明の武器取引資金を押さえろ。',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '航太郎先輩、本部監視室の望月です！ 直前にTXマートの監視カメラが“特務局の親鍵”で切断されました。罠に警戒してください！',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'suspicious',
        gesture: 'brace',
        text: '外周は俺が見張る。それにしても奇妙だな……なぜ国の予算ではなくコンビニの裏金庫から工作資金を拾わせるんだ？',
      },
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'salute',
        text: '詮索は現物を確保してからだ。ユリ、正面から突入するぞ。望月は通信の傍受を続けてくれ！',
      },
    ],
    outroLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'shocked',
        gesture: 'point',
        text: '航太郎、これを見て！ 金庫に入っていたのは現金だけじゃない……承認欄に「OVERLORD」と記された武器請求書よ！',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'yuri',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: 'えっ……OVERLORDって九条司令官のコードネームですよね！？ あっ、今僕の端末ログが誰かに上書きされかけて――',
      },
      {
        speakerId: 'kujo',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'calm',
        gesture: 'radio',
        text: '【司令部回線】敵側の偽装署名だ、動揺するな。それより現地警備網が反応している。隠れ家へ戻って生体認証ログを消去しろ。',
      },
    ],
  },

  m2_safehouse_heat: {
    introLines: [
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'suspicious',
        gesture: 'point',
        text: 'さっきのカメラの切断コード、やはり第0特務司令部の最高権限キーだった。誰かが俺たちを“強盗犯”に仕立てて口封じしようとしている。',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'yuri',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '先輩、隠れ家までの裏道ルートは僕が誘導します！ 急いで着替えて顔認識プロファイルを書き換えてください！',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kiryu',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'confront',
        text: '九条司令官の真意は、つくば中央銀行にある国際送金台帳を直接見れば分かる。まず足跡を消すわよ！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'mochizuki',
        presence: 'in_person',
        emotion: 'calm',
        gesture: 'radio',
        text: '着替え完了、生体追尾は切った。望月、次は中央銀行の3重金庫だ。内部ロックはどうなっている？',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'suspicious',
        gesture: 'radio',
        text: 'それが……銀行サーバーに「30分後に金庫データを自動焼却する」コマンドが予約されてます。実行権限は九条司令官の端末です……！',
      },
      {
        speakerId: 'kujo',
        listenerId: 'kiryu',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '【司令部回線】桐生、お前は欧州へ先発しパリ拠点を押さえろ。関と黒澤は中央銀行からSWIFT送金台帳を抜き出せ。',
      },
    ],
  },

  m3_bank_vault: {
    introLines: [
      {
        speakerId: 'kujo',
        listenerId: 'yuri',
        presence: 'radio',
        emotion: 'determined',
        gesture: 'radio',
        text: '【暗号無線】つくば中央銀行の地下金庫に、世界10カ国へ武器資金が流れたSWIFT元帳がある。焼却前に解錠できなければ作戦は終わるぞ。',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'suspicious',
        gesture: 'brace',
        text: '焼却コマンドを仕掛けた張本人が「急いで奪え」だなんて矛盾だらけね。中身を自分の目で確かめてやるわ。',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '航太郎先輩、金庫室の防壁は僕がバイパスしました！ 3重ダイヤルを解除して原本の台帳を奪ってください！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'shocked',
        gesture: 'point',
        text: 'SWIFT台帳を確保した……なんだこの送金先は！ パリ、ロンドン、ベルリン、ローマを経由してアルカディア帝国へ武器が流れている！',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'shocked',
        gesture: 'radio',
        text: 'うそ……全送金の最終承認ハッシュが、九条司令官の個人生体トークンと完全一致しました！ 僕、見てはいけないものを……！',
      },
      {
        speakerId: 'kujo',
        listenerId: 'mochizuki',
        presence: 'radio',
        emotion: 'calm',
        gesture: 'radio',
        text: '【司令部回線】望月、勝手な解析を止めろ。関、黒澤――百里基地から航空機で洋上中継局へ飛べ。命令に背けば反逆罪だ。',
      },
    ],
  },

  m4_jsdf_jet: {
    introLines: [
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '【衛星無線】先発先の欧州空域から割り込むぞ！ 今、九条が「関・黒澤両名は反逆罪で現場射殺可」の逮捕令状を下書きしたのを傍受した！',
      },
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'confront',
        text: '俺たちに罪を被せて闇に葬る気か……！ 先手を打つ。百里基地または民間超音速機を奪って太平洋へ脱出するぞ！',
      },
      {
        speakerId: 'yuri',
        listenerId: 'mochizuki',
        presence: 'in_person',
        emotion: 'calm',
        gesture: 'radio',
        text: '望月、あなたは本部に残って知らんふりをして。絶対に九条の前でボロを出さないでよ！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'point',
        text: 'よし、離陸成功！ [B]キーのアフターバーナーなら世界中の拠点へ一気に飛べる。',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '先輩！ 九条が僕の端末をロックし始めました！ 今のうちに蒼樹大島の中継ビーコン座標を受け取ってください――！',
      },
      {
        speakerId: 'kujo',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'suspicious',
        gesture: 'radio',
        text: '【暗号無線】無駄な逃亡だ、関。お前たちが蒼樹大島へ足を踏み入れれば、そこに待つ“追跡者”が全てを始末してくれる。',
      },
    ],
  },

  m5_ocean_recon: {
    introLines: [
      {
        speakerId: 'mochizuki',
        listenerId: 'yuri',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '蒼樹大島の地下には、つくばと欧州を結ぶ海底ケーブル迷宮があります！ 内部は実験用追跡兵器が巡回中――ブレーカーで足を止めながら暗号端末を抜いてください！',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'brace',
        text: '九条が仕向けた罠の迷宮ね。でもここで欧州ルートの原本を抜かなきゃ桐生と合流できない。行くわよ、航太郎！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'kiryu',
        presence: 'in_person',
        emotion: 'shocked',
        gesture: 'radio',
        text: '地下迷宮を突破したぞ、桐生！ 海底ログにパリ・ロンドン・ベルリン・ローマへの極秘兵器ネットワーク指令が記録されていた！',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '【パリ現地回線】よく生きて出たな！ パリから偽の国際手配信号が発信されている。エッフェル塔広場で落ち合って暗号ルータを押収するぞ！',
      },
      {
        speakerId: 'kujo',
        listenerId: 'mochizuki',
        presence: 'radio',
        emotion: 'suspicious',
        gesture: 'radio',
        text: '【本部内線傍受】望月分析官……お前、蒼樹大島の侵入パスを関へ流したな？ 私の司令室へ来い。',
      },
    ],
  },

  m6_france_eiffel: {
    introLines: [
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'point',
        text: 'よく来たな、航太郎、ユリ！ エッフェル塔広場の真下に偽装SWIFTルータがあるが、九条に買収された警備隊が包囲している。一気に制圧するぞ！',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kiryu',
        presence: 'in_person',
        emotion: 'shocked',
        gesture: 'confront',
        text: '私たちを国際テロリストに仕立てるためだけにパリの回線を使ったのね……絶対にルータを奪って潔白の証拠を掴む！',
      },
    ],
    outroLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kiryu',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'point',
        text: 'パリの偽装ルータ回収完了！ しかも英国艦隊にアルカディアへ先制攻撃させる偽装IFF信号がロンドンから送られているわ！',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: 'ハァ……ハァ……先輩、僕はなんとか管制室から脱出して地下回線に繋ぎました！ 今すぐロンドンへ飛んでください！',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'calm',
        gesture: 'salute',
        text: '望月の無事が確認できて何よりだ。ロンドン・テムズ河畔で英国艦隊への誤射命令を叩き潰すぞ！',
      },
    ],
  },

  m7_uk_thames: {
    introLines: [
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'suspicious',
        gesture: 'point',
        text: 'ロンドン・タワーブリッジの護衛部隊がIFF偽装ノードを守っている。奴らが英国海軍を誤爆させれば世界大戦の引き金になるぞ。',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'yuri',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: 'ユリ先輩！ 遠隔ハックが遮断されました。現場の護衛を排除して中継ノードを直接破壊してください！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'brace',
        text: 'IFF偽装ノード破壊完了！ これで英国艦隊の誤射は止まった。',
      },
      {
        speakerId: 'kujo',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'suspicious',
        gesture: 'radio',
        text: '【暗号無線】見事だな、関。だがお前たちがロンドンで遊んでいる間に、ベルリン地下武器庫の自動出荷コードが起動したぞ。',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'confront',
        text: 'いよいよ正体を隠さなくなったな……！ ベルリン・ブランデンブルク門の地下武器庫へ突入するぞ！',
      },
    ],
  },

  m8_germany_bavaria: {
    introLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'point',
        text: 'ブランデンブルク門の地下に重装甲武器庫が広がっているわ。内部は強力な電子妨害で照準補助が完全に効かない――自分のエイムだけが頼りよ！',
      },
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'confront',
        text: '柱と遮蔽物を盾にして正面から殲滅する。桐生、外周の退路は任せたぞ！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'shocked',
        gesture: 'point',
        text: '航太郎、武器庫の契約ログに「総統ブラッド＆OVERLORD(九条)」の連名と、ローマ地下カタコンベの認証番号があったぞ！',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: 'やっぱり九条司令官は最初からアルカディアと組んで世界転覆を……アッ、まずい！ 隠れ家の扉が破られ――ザザッ！',
      },
    ],
  },

  m9_italy_rome: {
    introLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'point',
        text: 'コロッセオ地下のカタコンベ金庫に欧州シンジケートのマスター鍵があるわ。重装処刑人《イージス》が巡回している迷宮だけど、必ず抜く！',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'suspicious',
        gesture: 'brace',
        text: 'さっき望月の通信が途中で切れたのが嫌な予感がする。俺も裏ルートから情報を追う、お前たちは迷宮を突破して鍵を奪え！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'salute',
        text: 'ローマのマスター鍵回収！ エジプト・ギザの軌道誘導局とインド・アグラの衛星追尾アレイの座標を完全に特定したぞ！',
      },
      {
        speakerId: 'kujo',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'calm',
        gesture: 'radio',
        text: '【暗号無線】お前たちの可愛い後輩・望月くんは本部地下で保護させてもらった。返してほしければ中東で軌道兵器の的になれ。',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'shocked',
        gesture: 'confront',
        text: '九条……望月に傷一つつけたら絶対に許さない！ 航太郎、今すぐギザの軌道誘導局を潰しに行くわよ！',
      },
    ],
  },

  m10_egypt_pyramids: {
    introLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'kiryu',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'point',
        text: '望月が人質に取られた。九条はギザの弾道誘導ビーコンを使って軌道衛星兵器の照準を世界首都に合わせる気だ。',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'brace',
        text: '俺がつくば周辺へ潜入して望月の監禁場所を洗う。お前たちはギザの護衛部隊を突破して誘導ビーコンを奪い取れ！',
      },
    ],
    outroLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'point',
        text: '弾道誘導ビーコン確保！ 軌道ミサイルの発射ロックは解除されたわ。',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: 'ザザッ……航太郎先輩！ 看守の端末から10秒だけ回線を繋ぎました！ インド・タージの衛星アレイが先輩たちの機体を撃墜しようとしています！',
      },
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'salute',
        text: '無事だったか望月！ 絶対に助けに行くぞ。まずはアグラの衛星追尾アレイを爆破する！',
      },
    ],
  },

  m11_india_taj: {
    introLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'point',
        text: 'タージ・マハル南広場の衛星追尾アレイが世界中の空を監視しているわ。警備部隊を蹴散らしてアレイを爆破する！',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'yuri',
        presence: 'radio',
        emotion: 'determined',
        gesture: 'radio',
        text: '【つくば潜入無線】望月が百里基地地下棟に監禁されていると確認した。だが突入にはNYリバティ島、ブラジル、豪州、中国の4つの統合キーが必要だ！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'confront',
        text: '衛星追尾アレイ爆破完了！ 九条の監視レーダーは完全にブラックアウトしたぞ。',
      },
      {
        speakerId: 'kujo',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'suspicious',
        gesture: 'radio',
        text: '【暗号無線】目を潰したつもりか、関……ならばニューヨーク・リバティ島の地下決済金庫に集めた精鋭に踏み潰されるがいい。',
      },
    ],
  },

  m12_usa_manhattan: {
    introLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'point',
        text: '自由の女神の足元に広がる地下決済金庫――あそこが北米資金と統合防衛コードの要塞だ。手動照準での激しい遮蔽戦になるぞ！',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'brace',
        text: '了解。金庫の柱を上手く使いながら武装警備班を排除して、統合防衛データを奪い取るわ！',
      },
    ],
    outroLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'point',
        text: '地下決済金庫の制圧＆防衛データ奪還完了！ これで敵の暗号網の半分が読めたわ。',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '【つくば潜入無線】いい腕だ！ 次は南米リオのキリスト像下にある秘密燃料誘導レーダーを叩き、ブラッドの艦隊を干上がらせろ！',
      },
    ],
  },

  m13_brazil_amazon: {
    introLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'point',
        text: 'リオの崖下拠点からアルカディア海軍へ秘密燃料が送られているわ。ここを破壊すれば敵艦隊を孤立させられる！',
      },
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'salute',
        text: '守備隊ごと補給レーダーを破壊して、九条とブラッドの兵站線を断ち切るぞ！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'kiryu',
        presence: 'in_person',
        emotion: 'calm',
        gesture: 'radio',
        text: 'リオの燃料誘導レーダーを無力化したぞ、桐生。南半球の敵補給線は潰れた！',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '【つくば潜入無線】助かった！ 今、望月が命懸けで外へ投げた微弱信号を受信――アルカディア本国防空の解除コードがシドニーを通過中だ！',
      },
    ],
  },

  m14_australia_opera: {
    introLines: [
      {
        speakerId: 'kiryu',
        listenerId: 'yuri',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '【衛星無線】シドニー・オペラハウス前の防衛部隊を突破して防空解除コードを奪え！ それがあれば黄金宮殿へ無傷で降下できる！',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'brace',
        text: 'いよいよ王手ね。解除コードを奪って、中国・紫禁城の最終統合コアへ向かうわよ！',
      },
    ],
    outroLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'point',
        text: 'シドニーの防空解除プロトコル取得！ 残る最後の鍵はアジアの黒室――中国・北京紫禁城よ！',
      },
      {
        speakerId: 'kujo',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'suspicious',
        gesture: 'radio',
        text: '【暗号無線】よくここまで生き延びたな、関、黒澤。だが紫禁城の最精鋭サイバー部隊はお前たちの想像を超えているぞ。',
      },
    ],
  },

  m15_china_shanghai: {
    introLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'kiryu',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'radio',
        text: '紫禁城前広場から黒室データホールへ突入する。ここを落とせば黄金宮殿突入権限が開く――桐生、つくば側の望月救出は頼んだぞ！',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'determined',
        gesture: 'radio',
        text: '【つくば突入無線】任せろ！ 今から百里監禁棟をこじ開けて望月を取り戻す。お前たちは手動エイム戦で黒室部隊を捻じ伏せてこい！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'point',
        text: '黒室データホール完全制圧！ ついに総統ブラッドが待つアルカディア黄金宮殿への突入権が揃ったぞ！',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'brace',
        text: '忘れないで航太郎。ブラッドの後ろで糸を引くのは九条――奴を倒して真実を吐かせるわよ！',
      },
    ],
  },

  m16_arcadia_blood: {
    introLines: [
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'confront',
        text: '黄金宮殿の玉座の間よ。ブラッドは側近を下げて一騎打ちを望んでいる――ここからは1対1の近接決戦。パリィと重撃で押し切って！',
      },
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'brace',
        text: '受けて立つ。総統ブラッドを正面から叩き伏せ、九条との密約を全て暴く！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'shocked',
        gesture: 'confront',
        text: '総統ブラッドを1対1で撃破した……！ だがブラッドが最期に言った「九条の野郎に、つくばの実験都市ごと売られた」とは一体……！？',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '航太郎先輩！！ 桐生先輩に救出されました！ 九条の私用サーバーを復号したら――OP 01から全部、九条が独裁衛星を起動するためブラッドすら使い捨てにしていたんです！',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'radio',
        emotion: 'urgent',
        gesture: 'radio',
        text: '【百里基地外縁無線】九条は百里基地の地下リアクターに立て籠もった！ 今すぐつくばへ戻り、黒幕と直接決着をつけろ！',
      },
    ],
  },

  m17_world_hegemony: {
    introLines: [
      {
        speakerId: 'kujo',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'calm',
        gesture: 'confront',
        text: 'ようこそ戻ったな、関、黒澤。世界10カ国を駆け巡り、余計な邪魔者もブラッドも全て片付けてくれたことには礼を言おう。',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'urgent',
        gesture: 'brace',
        text: '外側の警備部隊は俺と望月で押さえた！ 地下リアクターの真犯人はお前たちが正面から打ち倒せ！',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'salute',
        text: '先輩たち、最終停止プログラムは待機させてます！ 九条司令官を止めれば全てが終わります！',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kujo',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'point',
        text: 'あなたの「エクリプス・ソヴリン」はここで終わりよ、九条司令官。航太郎、最後の1対1決戦――全力を出し切って！',
      },
    ],
    outroLines: [
      {
        speakerId: 'kotaro',
        listenerId: 'kujo',
        presence: 'in_person',
        emotion: 'determined',
        gesture: 'confront',
        text: '九条誠二を完全制圧し、最終衛星コアを停止させた。あなたの独裁計画「エクリプス・ソヴリン」は永遠に葬られたぞ。',
      },
      {
        speakerId: 'mochizuki',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'calm',
        gesture: 'salute',
        text: 'やりましたね、航太郎先輩、ユリ先輩！ 全世界の偽装手配も解除され、僕たちの無実が証明されました！',
      },
      {
        speakerId: 'kiryu',
        listenerId: 'yuri',
        presence: 'in_person',
        emotion: 'calm',
        gesture: 'point',
        text: '長い一夜だったな。だがお前たち2人の突破力には完敗だ。さあ、夜明けのつくばへ戻ろう。',
      },
      {
        speakerId: 'yuri',
        listenerId: 'kotaro',
        presence: 'in_person',
        emotion: 'calm',
        gesture: 'salute',
        text: 'つくばから世界10カ国、そしてこの地下リアクターまで……本当にお疲れ様、航太郎。あなたとなら、どんな任務も怖くなかったわ。',
      },
    ],
  },
};

export function getStoryScript(missionId: string): MissionStoryScript {
  return (
    STORY_SCRIPTS[missionId] ?? {
      introLines: [
        {
          speakerId: 'kujo',
          listenerId: 'kotaro',
          presence: 'radio',
          emotion: 'urgent',
          gesture: 'radio',
          text: '作戦エリアへ展開し、目標を確保せよ。',
        },
      ],
      outroLines: [
        {
          speakerId: 'kotaro',
          listenerId: 'yuri',
          presence: 'in_person',
          emotion: 'determined',
          gesture: 'salute',
          text: '目標確保完了。次の座標へ移動する。',
        },
      ],
    }
  );
}

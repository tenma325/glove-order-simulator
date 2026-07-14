window.GLOVE_CATALOG = {
  shop: {
    name: 'KOSHIEN CRAFT GLOVE ORDER',
    staffEmail: 'shop@example.com',
    currency: 'JPY',
    taxIncluded: true
  },
  baseTypes: [
    { id: 'hard', label: '硬式', price: 68000, description: '高校・大学・社会人向けの高耐久レザー' },
    { id: 'rubber', label: '軟式', price: 42000, description: '草野球・一般軟式向け。軽さと扱いやすさ重視' },
    { id: 'soft', label: 'ソフトボール', price: 46000, description: '大きめポケットと深め設計' }
  ],
  positions: [
    { id: 'pitcher', label: '投手', multiplier: 1.05, allowedWebs: ['closed', 'basket', 'twoPiece'] },
    { id: 'infielder', label: '内野手', multiplier: 1, allowedWebs: ['single', 'cross', 'iWeb'] },
    { id: 'outfielder', label: '外野手', multiplier: 1.08, allowedWebs: ['hWeb', 'cross', 'trapeze'] },
    { id: 'first', label: '一塁手', multiplier: 1.12, allowedWebs: ['mitt', 'single'] },
    { id: 'catcher', label: '捕手', multiplier: 1.18, allowedWebs: ['catcher'] }
  ],
  models: [
    { id: 'classic', label: 'クラシックプロ', price: 0, sizes: ['27.5cm', '28.0cm', '28.5cm', '29.0cm'] },
    { id: 'deep', label: 'ディープポケット', price: 5200, sizes: ['28.0cm', '28.5cm', '29.5cm', '30.5cm'] },
    { id: 'light', label: 'ライトフィール', price: 3800, sizes: ['27.0cm', '27.5cm', '28.0cm', '28.5cm'] },
    { id: 'proEdge', label: 'プロエッジ別注', price: 9800, sizes: ['28.0cm', '29.0cm', '30.0cm', '31.0cm'] }
  ],
  colors: [
    { id: 'tan', label: 'タン', hex: '#B8743B', premium: 0 },
    { id: 'cork', label: 'コルク', hex: '#D29A5A', premium: 0 },
    { id: 'camel', label: 'キャメル', hex: '#C4813A', premium: 0 },
    { id: 'orange', label: 'オレンジ', hex: '#C45A1A', premium: 0 },
    { id: 'black', label: 'ブラック', hex: '#17130F', premium: 0 },
    { id: 'brown', label: 'ブラウン', hex: '#60351D', premium: 0 },
    { id: 'red', label: 'レッド', hex: '#9E1F1F', premium: 2200 },
    { id: 'navy', label: 'ネイビー', hex: '#152A4A', premium: 2200 },
    { id: 'green', label: 'グリーン', hex: '#224A2D', premium: 2200 },
    { id: 'white', label: 'ホワイト', hex: '#F1E7D7', premium: 1800 }
  ],
  stitchColors: [
    { id: 'white', label: 'ホワイト', hex: '#F7F1E6', premium: 0 },
    { id: 'gold', label: 'ゴールド', hex: '#D9A441', premium: 800 },
    { id: 'red', label: 'レッド', hex: '#C92F2F', premium: 800 },
    { id: 'blue', label: 'ブルー', hex: '#2E5F9E', premium: 800 },
    { id: 'black', label: 'ブラック', hex: '#17130F', premium: 0 }
  ],
  parts: [
    { id: 'palm', label: '本体・捕球面', type: 'leather' },
    { id: 'back', label: '背面', type: 'leather' },
    { id: 'thumb', label: '親指', type: 'leather' },
    { id: 'fingers', label: '指袋', type: 'leather' },
    { id: 'web', label: 'ウェブ', type: 'leather' },
    { id: 'laces', label: '革ひも', type: 'leather' },
    { id: 'binding', label: 'ハミダシ', type: 'leather' },
    { id: 'stitch', label: '縫い糸', type: 'stitch' }
  ],
  webs: [
    { id: 'single', label: 'シングルネット', price: 0 },
    { id: 'cross', label: 'クロスウェブ', price: 1800 },
    { id: 'iWeb', label: 'Iウェブ', price: 2200 },
    { id: 'hWeb', label: 'Hウェブ', price: 2200 },
    { id: 'basket', label: 'バスケット', price: 2800 },
    { id: 'closed', label: 'クローズド', price: 2800 },
    { id: 'twoPiece', label: 'ツーピース', price: 4200 },
    { id: 'trapeze', label: 'トラピーズ', price: 3600 },
    { id: 'mitt', label: 'ファーストミット', price: 5200 },
    { id: 'catcher', label: 'キャッチャーミット', price: 6800 }
  ],
  specs: {
    edge: [
      { id: 'cut', label: '切りハミ', price: 0 },
      { id: 'rolled', label: '玉ハミ', price: 1800 },
      { id: 'double', label: 'ダブル玉ハミ', price: 3200 }
    ],
    core: [
      { id: 'soft', label: '柔らかめ', price: 0 },
      { id: 'normal', label: '標準', price: 0 },
      { id: 'hard', label: '硬め', price: 1200 },
      { id: 'proHard', label: 'プロ硬め', price: 2400 }
    ],
    embroideryFonts: [
      { id: 'block', label: 'ブロック体' },
      { id: 'script', label: '筆記体' },
      { id: 'mincho', label: '明朝体' },
      { id: 'gothic', label: 'ゴシック体' }
    ]
  },
  options: {
    embroideryBase: 2200,
    embroideryPerChar: 180,
    embossing: 1600,
    specialLeatherLabel: 1200,
    fastProof: 900
  },
  defaults: {
    baseType: 'rubber',
    position: 'infielder',
    model: 'classic',
    size: '28.0cm',
    webShape: 'single',
    edge: 'cut',
    core: 'normal',
    view: 'front',
    tilt: 18,
    pocketDepth: 45,
    firmness: 55,
    embossing: false,
    specialLeatherLabel: false,
    fastProof: false,
    embroidery: {
      enabled: true,
      text: 'KOSHIEN',
      color: 'gold',
      font: 'block'
    },
    colors: {
      palm: 'tan',
      back: 'tan',
      thumb: 'brown',
      fingers: 'cork',
      web: 'tan',
      laces: 'black',
      binding: 'camel',
      stitch: 'gold'
    }
  },
  statuses: ['新規受付', '入金確認済み', '製作中', '検品中', '発送済み', 'キャンセル']
};

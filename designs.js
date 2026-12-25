/* The eight card looks. Every card is 500 x 300 units, whatever size it is shown at. */
(function () {
  let n = 0; const id = () => `e${Date.now().toString(36)}${(n += 1)}`;
  const text = (field, x, y, w, h, o) => ({ id: id(), type: 'text', field, x, y, w, h, font: 'Figtree', size: 30, weight: 600, color: '#16181d', align: 'center', ...o });
  const box = (type, x, y, w, h, fill, round = 0) => ({ id: id(), type, x, y, w, h, fill, round });
  const pic = (x, y, w, h, round = 10) => ({ id: id(), type: 'image', field: 'picture', x, y, w, h, round });
  const G = 'Gabarito';
  const LOOKS = {
    classic: { name: 'Classic White', make: () => ({ bg: '#ffffff', bgBack: '#ffffff', radius: 18,
      front: [text('front', 30, 40, 440, 220, { size: 40, font: G, weight: 700 })],
      back: [text('front', 30, 26, 440, 50, { size: 19, weight: 600, color: '#4b5160' }), box('rect', 220, 84, 60, 4, '#ff9d00', 2), text('back', 30, 100, 440, 130, { size: 32 }), text('extra', 30, 236, 440, 44, { size: 18, weight: 400, color: '#4b5160' })] }) },
    dark: { name: 'Dark Mode', make: () => ({ bg: '#17212f', bgBack: '#0f1722', radius: 18,
      front: [box('rect', 0, 0, 10, 300, '#ffb000'), text('front', 40, 40, 430, 220, { size: 42, font: G, weight: 700, color: '#ffffff', align: 'left' })],
      back: [box('rect', 0, 0, 10, 300, '#ffb000'), text('front', 40, 30, 430, 46, { size: 20, color: '#c2cad8', align: 'left' }), text('back', 40, 84, 430, 140, { size: 38, font: G, weight: 700, color: '#ffcf66', align: 'left' }), text('extra', 40, 232, 430, 44, { size: 18, weight: 400, color: '#c2cad8', align: 'left' })] }) },
    language: { name: 'Language Card', make: () => ({ bg: '#0a6e5c', bgBack: '#ffffff', radius: 18,
      front: [text('front', 30, 60, 440, 130, { size: 62, font: 'Anek Bangla', weight: 700, color: '#ffffff' }), text('extra', 30, 200, 440, 44, { size: 22, weight: 500, color: '#d3f3ea' })],
      back: [box('rect', 0, 0, 500, 96, '#0a6e5c'), text('front', 20, 14, 460, 68, { size: 34, font: 'Anek Bangla', weight: 700, color: '#ffffff' }), text('back', 30, 112, 440, 110, { size: 38, font: G, weight: 700 }), text('extra', 30, 230, 440, 44, { size: 20, weight: 500, color: '#0a6e5c' })] }) },
    image: { name: 'Image Focus', make: () => ({ bg: '#fff4d6', bgBack: '#fff4d6', radius: 18,
      front: [pic(24, 24, 210, 252), text('front', 254, 40, 226, 220, { size: 32, font: G, weight: 700, align: 'left' })],
      back: [pic(24, 24, 210, 252), text('back', 254, 40, 226, 160, { size: 30, align: 'left' }), text('extra', 254, 210, 226, 60, { size: 17, weight: 400, color: '#4a4230', align: 'left' })] }) },
    cloze: { name: 'Cloze Deletion', make: () => ({ bg: '#ffffff', bgBack: '#ffffff', radius: 18,
      front: [box('rect', 0, 0, 500, 14, '#2457d6'), text('front', 40, 40, 420, 220, { size: 29, weight: 500, align: 'left' })],
      back: [box('rect', 0, 0, 500, 14, '#2457d6'), text('front', 40, 34, 420, 170, { size: 29, weight: 500, align: 'left' }), text('back', 40, 210, 420, 40, { size: 19, weight: 600, color: '#2457d6', align: 'left' }), text('extra', 40, 248, 420, 36, { size: 17, weight: 400, color: '#4b5160', align: 'left' })] }) },
    science: { name: 'Science & Math', make: () => ({ bg: '#e6f0ff', bgBack: '#e6f0ff', radius: 18,
      front: [box('rect', 0, 0, 150, 300, '#1c3f94'), { ...text(null, 10, 100, 130, 100, { size: 78, font: G, weight: 700, color: '#ffffff' }), text: '?' }, text('front', 172, 30, 304, 240, { size: 32, font: G, weight: 700, color: '#10214d', align: 'left' })],
      back: [box('rect', 0, 0, 150, 300, '#1c3f94'), { ...text(null, 10, 100, 130, 100, { size: 78, font: G, weight: 700, color: '#ffffff' }), text: '=' }, text('back', 172, 30, 304, 170, { size: 32, color: '#10214d', align: 'left' }), text('extra', 172, 206, 304, 66, { size: 18, weight: 400, color: '#33457a', align: 'left' })] }) },
    definition: { name: 'Definition', make: () => ({ bg: '#fdf0ee', bgBack: '#fdf0ee', radius: 18,
      front: [text('front', 40, 80, 420, 90, { size: 48, font: 'Noto Serif Bengali', weight: 650, color: '#7a1424', align: 'left' }), box('rect', 40, 180, 420, 3, '#7a1424'), text('extra', 40, 192, 420, 40, { size: 20, weight: 500, color: '#5d3037', align: 'left' })],
      back: [text('front', 40, 26, 420, 48, { size: 28, font: 'Noto Serif Bengali', weight: 650, color: '#7a1424', align: 'left' }), box('rect', 40, 80, 420, 3, '#7a1424'), text('back', 40, 94, 420, 180, { size: 27, weight: 500, align: 'left' })] }) },
    compact: { name: 'Compact', make: () => ({ bg: '#ffffff', bgBack: '#ffffff', radius: 8,
      front: [text('front', 14, 14, 472, 272, { size: 58, font: G, weight: 700 })],
      back: [text('back', 14, 14, 472, 200, { size: 52, weight: 600 }), text('extra', 14, 220, 472, 66, { size: 30, weight: 500, color: '#4b5160' })] }) },
  };
  const card = (front, back, extra = '') => ({ front, back, extra });
  const STARTERS = [
    { name: 'Bangla for visitors', look: 'language', color: '#0a6e5c', cards: [card('ধন্যবাদ', 'Thank you', 'dhonnobad'), card('হ্যাঁ', 'Yes', 'hyã'), card('না', 'No', 'na'), card('পানি', 'Water', 'pani'), card('ভাত', 'Cooked rice', 'bhat'), card('ভালো', 'Good', 'bhalo'), card('বন্ধু', 'Friend', 'bondhu'), card('বই', 'Book', 'boi'), card('আজ', 'Today', 'aj'), card('কাল', 'Tomorrow, or yesterday', 'kal'), card('কত?', 'How much?', 'koto'), card('আমি', 'I, me', 'ami')] },
    { name: 'Machine learning basics', look: 'cloze', color: '#2457d6', cards: [card('A model that does well on its training data but badly on new data is {{c1::overfitting}}.', ''), card('{{c1::Gradient descent}} changes the weights in small steps that lower the loss.', ''), card('Data kept aside until the very end to judge a model is the {{c1::test set}}.', ''), card('{{c1::Dropout}} switches off random units during training to reduce overfitting.', ''), card('Precision asks how many flagged items were right. {{c1::Recall}} asks how many real items were found.', ''), card('The {{c1::learning rate}} sets how big each training step is.', ''), card('A layer that slides small filters over an image is a {{c1::convolution}}.', ''), card('Softmax turns scores into {{c1::probabilities}} that add up to {{c2::1}}.', ''), card('In k-fold cross-validation, every sample is used for testing exactly {{c1::once}}.', ''), card('Using a model on new data, after training is over, is called {{c1::inference}}.', '')] },
    { name: 'Capitals of Asia', look: 'dark', color: '#17212f', cards: [card('Bangladesh', 'Dhaka'), card('Nepal', 'Kathmandu'), card('Bhutan', 'Thimphu'), card('Japan', 'Tokyo'), card('Mongolia', 'Ulaanbaatar'), card('Vietnam', 'Hanoi'), card('Thailand', 'Bangkok'), card('Laos', 'Vientiane'), card('Cambodia', 'Phnom Penh'), card('Kazakhstan', 'Astana'), card('Uzbekistan', 'Tashkent'), card('Oman', 'Muscat')] },
  ];
  window.Designs = { LOOKS, STARTERS, id, text, box, pic };
})();

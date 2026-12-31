/** Part two: in a café, and other small transactions. */
import type { Item, Scene } from '../../../core/types.ts';
import { ORDER_DRINK } from '../responses.ts';
import { aside, get, hear, L, line, make, note, read, reply, say, trap } from '../write.ts';

const DRINKS = '(아메리카노|라떼|카페라떼|커피|녹차|차|물|주스|카푸치노|바닐라라떼|디카페인|디카페인커피|홍차|핫초코|에스프레소|레모네이드|유자차|콜드브루)';

export const scenes: Scene[] = [
  {
    id: 'coffee', part: 'cafe', title: 'One coffee, please', face: '커피 하나 주세요.', can: 'Order something to drink, the way you like it', topics: ['food', 'travel'],
    steps: [
      aside('A small café. The person behind the counter looks up.'),
      hear('coffee.1', 'order-q', L('staffA', '어서 오세요. 주문하시겠어요?', 'Welcome. Would you like to order?'), 'What would she like you to do?', ['Order', 'Sit down', 'Wait a moment'],
        note('주문하시겠어요?', ['주문 is an order. 하시겠어요? is a respectful “would you like to?”. Staff also say 주문 도와드릴까요? (“shall I help you order?”) or 뭐 드릴까요? (“what can I get you?”).', '어서 오세요 is “welcome”. It isn’t a question, so you don’t need to answer it.'])),
      reply('coffee.2', 'juseyo', 'Order a drink the way you like it.', say([['커피 하나 주세요.', 'One coffee, please.'], ['아메리카노 주세요.', 'An americano, please.'], ['라떼 한 잔 주세요.', 'One latte, please.']],
        [ORDER_DRINK],
        [trap(`${DRINKS} (하나|한 잔)? (줘|줄래)`, 'register', 'Correct Korean, too casual for someone you don’t know. 주세요 is what you want.', '커피 하나 주세요.'),
          trap(`${DRINKS} (하나|한 잔)? 원해요`, 'understandable', '원해요 is “I want”, but nobody orders with it. 주세요 is the natural way.', '커피 하나 주세요.'),
          trap(`(하나|한 잔) ${DRINKS} 주세요`, 'understandable', 'She’ll get it. Korean puts the thing first, then how many.', '커피 하나 주세요.')], { pieces: ['커피', '하나', '주세요'] }),
        note('… 주세요', ['Name the thing, then 주세요: “please give me”. This one pattern will feed you anywhere in Korea.', 'To say how many, put the number after the thing: 커피 하나, “coffee, one”. For cups you can also say 한 잔, 두 잔.'],
          [['물 주세요.', 'Water, please.'], ['이거 두 개 주세요.', 'Two of these, please.']])),
      hear('coffee.3', 'hot-ice', L('staffA', '따뜻한 걸로 드릴까요, 아이스로 드릴까요?', 'Would you like it hot or iced?'), 'What’s she asking?', ['Hot or iced', 'Large or small', 'With milk or without'],
        note('따뜻한 거 / 아이스', '따뜻한 is warm, 거 is “one”. 따뜻한 걸로 is “as a warm one”. 드릴까요? means “shall I give you…?”, with the speaker lowering themselves to be polite.')),
      reply('coffee.4', 'choose', 'Choose one.', say([['따뜻한 걸로 주세요.', 'Hot, please.'], ['아이스로 주세요.', 'Iced, please.']],
        ['(따뜻한 걸로|따뜻한 거로|따뜻한 거|뜨거운 걸로|뜨거운 거|핫으로|아이스로|아이스|차가운 걸로|차가운 거|시원한 걸로|시원한 거) (주세요|할게요|부탁해요|부탁드려요|요|주시겠어요)?', '(아이스|따뜻한 거|핫)(이요|요)?'],
        [trap('네', 'offtopic', 'She offered two things, so yes doesn’t tell her which. Pick one: 따뜻한 거요, or 아이스요.', '따뜻한 거요.')], { pieces: ['따뜻한', '걸로', '주세요'] }),
        note('…(으)로 주세요', 'When someone offers a choice, put (으)로 after the one you want. 아이스로, 이걸로, 큰 걸로. Even shorter: 아이스요.')),
      hear('coffee.5', 'anything-else', L('staffA', '더 필요한 거 있으세요?', 'Do you need anything else?'), '더 is more. What is she checking?', ['Whether you’d like anything else', 'Whether you’d like a bigger one', 'Whether you have a coupon']),
      reply('coffee.6', 'no-thanks', 'That’s everything. Say no, politely.', say([['아니요, 괜찮아요.', 'No, I’m fine, thanks.'], ['아니요, 그게 다예요.', 'No, that’s all.']],
        ['(아니요|아뇨)? (괜찮아요|괜찮습니다|없어요|그게 다예요|그거면 돼요|됐어요|이거면 돼요|다예요)', '(네)? (그게 다예요|그거면 돼요|이거면 돼요)', '아니요|아뇨'],
        [], { pieces: ['아니요', '괜찮아요'] }),
        note('괜찮아요', 'It means “it’s fine”. After an offer, that’s a soft “no, thank you”. If you do want something, say 네, and what it is, because 괜찮아요 will be heard as no.')),
      aside('You reach the counter of another café the next day. No one asks anything in the same words.'),
      line(L('staffB', '안녕하세요. 뭐 드릴까요?', 'Hello. What can I get you?')),
      reply('coffee.7', 'count', 'You’re with a friend. Order two of something.', say([['아메리카노 두 잔 주세요.', 'Two americanos, please.'], ['라떼 두 개 주세요.', 'Two lattes, please.']],
        [`${DRINKS} (두 잔|두 개|둘) (이요|주세요|주시겠어요|부탁해요|부탁드려요|할게요)`, `${DRINKS} (하나|한 잔)?(랑|이랑|하고|와|과) ${DRINKS} (하나|한 잔)? (주세요|주시겠어요|할게요)`],
        [trap(`${DRINKS} (이 잔|이 개|이) 주세요`, 'understandable', 'Things are counted with the other set of numbers: 하나, 둘, 셋. Before a counting word they shorten to 한, 두, 세.', '아메리카노 두 잔 주세요.'),
          trap(`${DRINKS} (둘 잔|둘 개) 주세요`, 'understandable', 'Before 잔 or 개, 둘 becomes 두.', '아메리카노 두 잔 주세요.'),
          trap(`${DRINKS} (하나|한 잔)? 주세요`, 'offtopic', 'That gets you one. For two: 두 잔.', '아메리카노 두 잔 주세요.')], { pieces: ['아메리카노', '두', '잔', '주세요'] }),
        note('One, two, three things', '하나, 둘, 셋, 넷, 다섯 on their own. Before a counting word: 한 잔, 두 잔, 세 잔, 네 잔, 다섯 잔. 잔 is for cups, 개 for most things, 명 for people.', [['세 명이에요.', 'There are three of us.'], ['빵 네 개 주세요.', 'Four pastries, please.']])),
      hear('coffee.8', 'hot-ice', L('staffB', '아이스 맞으세요?', 'Iced, is that right?'), 'What’s he making sure of?', ['That you want them iced', 'That you’ve paid', 'That there are two']),
      line(L('staffB', '네, 잠시만 기다려 주세요.', 'Okay, just a moment please.')),
    ],
    outside: 'If there’s a Korean café or bakery near you, one 커피 하나 주세요 is a complete visit. If they answer in English, that’s fine too.',
    media: ['kitchen'],
  },
  {
    id: 'here', part: 'cafe', title: 'Having it here?', face: '여기서 드시고 가세요?', can: 'Understand “for here or to go?” however it’s asked, and answer', topics: ['food', 'travel'],
    steps: [
      aside('You’ve ordered. There’s one more question, and it tends to come fast.'),
      hear('here.1', 'here-togo', L('staffA', '여기서 드시고 가세요?', 'Will you be having it here?'), 'What does she want to know?', ['Whether you’re staying to have it here', 'Whether you’re leaving now', 'Whether you’ve been here before'],
        note('드시고 가세요?', ['드시고 is “eat or drink, and then”. 가세요 is “go”. So: are you having it, then going? It isn’t the 가세요 of 안녕히 가세요. Nobody is sending you away.', '드시다 is the respectful word for eating and drinking. She uses it because she’s talking about you.'])),
      reply('here.2', 'stay', 'You’d like to stay. Tell her.', say([['네, 먹고 갈게요.', 'Yes, I’ll have it here.'], ['여기서 먹을게요.', 'I’ll have it here.'], ['마시고 갈게요.', 'I’ll drink it here.']],
        ['(네)? (여기서|여기에서|매장에서)? (먹고|마시고) (갈게요|가요|갈 거예요)', '(네)? (여기서|여기에서|매장에서) (먹을게요|마실게요|먹어요|마셔요|먹을 거예요|마실 거예요|요)', '(네)? (먹을게요|마실게요)', '네', '네 (여기서|매장에서)요', '매장이요'],
        [trap('(네)? (여기서|여기에서)? 드시고 (갈게요|가요|갈 거예요)|(여기서)? 드실게요', 'wrong', 'She said 드시고 to respect you. Said about yourself, it honors you in your own mouth. Yours is 먹고.', '먹고 갈게요.'),
          trap('여기 (먹을게요|마실게요)', 'understandable', 'She’ll follow. When something happens in a place, the place takes 서: 여기서.', '여기서 먹을게요.'),
          trap('(여기서)? (먹고 갈게|먹을게)', 'register', 'Friendly-casual. Add 요 for staff.', '먹고 갈게요.')], { pieces: ['네', '먹고', '갈게요'] }),
        note('갈게요', ['-ㄹ게요 is “I’ll…”, said in response to someone. You’re telling her what you’ll do so she can act on it. It’s only ever about yourself.', 'It’s written 게 and sounds like 께: [갈께요], [머글께요].'], [['여기서 먹을게요.', 'I’ll have it here.']])),
      aside('Another day, another counter. You’re in a hurry this time.'),
      hear('here.3', 'here-togo', L('staffB', '드시고 가시나요, 아니면 포장이세요?', 'Having it here, or is it to go?'), 'Same question, new shape. What are the two choices?', ['Here, or to go', 'Cash, or card', 'Now, or later'],
        note('Listen for one of two words', '드시 means staying. 포장 means taking it to go. Whatever is wrapped around them, catch one and you have the question.')),
      reply('here.4', 'takeout', 'You’re taking it with you.', say([['포장해 주세요.', 'To go, please.'], ['포장이요.', 'To go.'], ['가져갈게요.', 'I’ll take it with me.']],
        ['포장(으로)? (해 주세요|할게요|이에요|이요|부탁해요|부탁드려요|부탁드립니다)', '(가져갈게요|가지고 갈게요|들고 갈게요|테이크아웃이요|테이크아웃 할게요|테이크아웃으로 주세요|테이크아웃 해 주세요)'],
        [trap('포장 주세요', 'understandable', 'You’ll get your bag. 포장 is something people do, so it takes 해: 포장해 주세요.', '포장해 주세요.'),
          trap('포장해 줘', 'register', 'Correct Korean, too casual for someone you don’t know.', '포장해 주세요.'),
          trap('네', 'offtopic', 'He gave two choices, so he’ll have to ask again. Pick one: 포장이요.', '포장이요.')], { pieces: ['포장', '해', '주세요'] }),
        note('포장', '포장 is wrapping or packing. Short answers are fine at a counter: 포장이요 is complete and polite.')),
      read('here.5', 'here-togo', 'sign', L('staffA', '매장 식사 / 포장', 'Eat in / To go'), 'A kiosk screen. You’re eating in. Which do you press?', ['매장 식사', '포장']),
      aside('Lunchtime in a bakery. The machine hisses just as he speaks, and all you catch is …세요?'),
      reply('here.6', 'pardon', 'Get another chance at it.', say([['네? 다시 한번 말씀해 주세요.', 'Sorry? Please say that again.'], ['네?', 'Sorry?'], ['죄송해요, 못 들었어요.', 'Sorry, I didn’t catch that.']],
        ['(네)? (죄송해요|죄송합니다|죄송하지만)? (다시|다시 한번|한번 더) (말씀해 주세요|말해 주세요|말씀해 주시겠어요)', '네', '(네)? (죄송해요|죄송합니다)? (잘)? 못 들었어요', '뭐라고 하셨어요'])),
      hear('here.7', 'here-togo', L('staffC', '매장에서 드시고 가시나요?', 'Are you having it in the shop?'), 'What did he ask?', ['Whether you’re eating in', 'Whether you want a bag', 'Whether you’d like it cut']),
      reply('here.8', 'both', 'You bought two. One is for now, one is for later. Try to say so.', say([['하나는 먹고 가고, 하나는 포장해 주세요.', 'I’ll have one here, and please pack the other.'], ['이건 여기서 먹고, 이건 포장해 주세요.', 'I’ll have this one here, and this one to go, please.']],
        ['(하나는|이건|이거는|한 개는|이 빵은) (여기서)? (먹고 가고|먹고 갈게요|먹고|먹을게요|먹을 거고) (그리고)? (하나는|이건|이거는|저건|한 개는|다른 하나는|나머지는) (포장해 주세요|포장이요|가져갈게요|포장할게요|포장해 주시겠어요)', '(하나는|한 개는|이건|이거는) (포장해 주세요|포장이요|포장해 주시고) (그리고)? (하나는|한 개는|이건|이거는|다른 하나는|나머지는) (여기서)? (먹을게요|먹고 갈게요)', '하나만 포장해 주세요'],
        [trap('.*드시고.*', 'wrong', 'So close. About yourself, 먹고 rather than 드시고.', '하나는 먹고 가고, 하나는 포장해 주세요.')], { pieces: ['하나는', '먹고', '가고', '하나는', '포장해', '주세요'] }),
        note('하나는 … 하나는 …', '는 sets things side by side: “this one, …; that one, …”. It’s what makes the contrast clear.')),
      line(L('staffC', '네, 알겠습니다.', 'Certainly.')),
    ],
    outside: 'If you order in Korean somewhere this week and the question comes too fast, you have 네? and 다시 한번 말씀해 주세요. That’s all you need.',
    media: ['kitchen'],
  },
  {
    id: 'pay', part: 'cafe', title: 'How much is it?', face: '얼마예요?', can: 'Ask a price, understand it, and pay', topics: ['food', 'travel', 'shopping'],
    steps: [
      aside('A market stall with ceramics. You pick up a small blue cup.'),
      reply('pay.1', 'how-much', 'Ask how much it is.', say([['이거 얼마예요?', 'How much is this?'], ['얼마예요?', 'How much is it?']],
        ['(이거|이건|이게|이 컵|이 컵은|저거|그거)? (얼마예요|얼마입니까|얼마죠|얼마인가요|얼마에요)', '(이거)? 가격이 (어떻게 돼요|얼마예요|어떻게 되세요)'],
        [trap('(이거)? 얼마(야)?', 'register', 'To someone selling you something, 얼마예요?', '얼마예요?')], { pieces: ['이거', '얼마예요'] }),
        note('이거, 그거, 저거', '이거 is this one, near me. 그거 is that one, near you or just mentioned. 저거 is that one over there. Point and add 얼마예요? and you can shop.')),
      hear('pay.2', 'won', L('staffB', '만 오천 원이에요.', 'It’s 15,000 won.'), 'How much?', ['15,000 won', '10,500 won', '5,000 won'],
        note('Counting money', ['Prices use the numbers from Chinese: 일 이 삼 사 오 육 칠 팔 구 십. Then 백 is 100, 천 is 1,000 and 만 is 10,000.', 'Korean counts in ten-thousands. 만 오천 is one 만 and five 천, 15,000. 이만 is 20,000. A coffee is often around 사천오백 원, 4,500.'], [['오천 원이에요.', 'It’s 5,000 won.'], ['이만 원이에요.', 'It’s 20,000 won.']])),
      reply('pay.3', 'take-this', 'You’ll take it.', say([['이걸로 할게요.', 'I’ll take this one.'], ['이거 주세요.', 'This one, please.']],
        ['(네)? (그럼)? (이거|이걸|이걸로|이 컵|그거) (하나)? (주세요|할게요|살게요|주시겠어요)'],
        [trap('이거 (사요|사고 싶어요)', 'understandable', 'Clear enough. At a counter, people say 이거 주세요 or 이걸로 할게요.', '이걸로 할게요.')], { pieces: ['이걸로', '할게요'] })),
      hear('pay.4', 'pay-q', L('staffB', '결제는 어떻게 하시겠어요?', 'How would you like to pay?'), '결제 is payment. What’s he asking?', ['How you’d like to pay', 'Whether you’d like it wrapped', 'Where you’re from']),
      reply('pay.5', 'by-card', 'You’re paying by card.', say([['카드로 할게요.', 'By card, please.'], ['카드 돼요?', 'Can I use a card?']],
        ['카드(로)? (할게요|결제할게요|계산할게요|주세요|요|해 주세요|낼게요|부탁드려요)', '카드(요|이요)?', '카드(도)? (돼요|되나요|받으세요|가능해요)', '(현금으로|현금) (할게요|낼게요|이요|결제할게요)', '(여기요)?'],
        [trap('카드를 할게요', 'understandable', 'He’ll take the card. “By” card is 로: 카드로.', '카드로 할게요.')], { pieces: ['카드로', '할게요'] })),
      hear('pay.6', 'receipt', L('staffB', '영수증 드릴까요?', 'Would you like the receipt?'), 'He’s holding a slip of paper. What’s the question?', ['Do you want the receipt?', 'Do you want a bag?', 'Do you have a coupon?']),
      reply('pay.7', 'no-thanks', 'You don’t need it.', say([['아니요, 괜찮아요.', 'No, thank you.'], ['괜찮아요.', 'I’m fine, thanks.']],
        ['(아니요|아뇨)? (괜찮아요|괜찮습니다|됐어요|필요 없어요|안 주셔도 돼요|버려 주세요)', '아니요|아뇨'],
        [trap('네 괜찮아요', 'understandable', 'Half yes, half no. He may hesitate. 아니요, 괜찮아요 is a clear no.', '아니요, 괜찮아요.')])),
      aside('On the way home you stop at a stationery shop.'),
      read('pay.8', 'won', 'sign', L('staffA', '공책 3,500원', 'Notebook, 3,500 won'), 'How would you say that price?', ['삼천오백 원', '삼만 오천 원', '삼백오십 원']),
      hear('pay.9', 'won', L('staffA', '모두 이만 삼천 원입니다.', 'That’s 23,000 won altogether.'), 'What’s the total?', ['23,000 won', '32,000 won', '2,300 won']),
      line(L('staffA', '감사합니다. 또 오세요!', 'Thank you. Come again!')),
    ],
    media: ['market'],
  },
  {
    id: 'is-there', part: 'cafe', title: 'Is there …? Where is it?', face: '화장실이 어디예요?', can: 'Ask for what you need and follow the answer', topics: ['travel', 'home'],
    steps: [
      aside('You’ve settled at a table with your laptop.'),
      reply('is-there.1', 'have-q', 'Ask if they have Wi-Fi.', say([['와이파이 있어요?', 'Is there wifi?'], ['혹시 와이파이 있어요?', 'Do you have wifi, by any chance?']],
        ['(혹시)? (여기)? 와이파이(가|는)? (있어요|있나요|돼요|되나요|있습니까)'],
        [trap('와이파이 있어', 'register', 'Add 요 and it’s right.', '와이파이 있어요?')], { pieces: ['혹시', '와이파이', '있어요'] }),
        note('있어요 / 없어요', ['있어요 is “there is” and “I have”. 없어요 is “there isn’t” and “I don’t have”. As a question, only your voice goes up.', '혹시 at the front is “by any chance”. It makes any question gentler.'], [['시간 있어요?', 'Do you have time?'], ['우유 없어요.', 'There’s no milk.']])),
      hear('is-there.2', 'have', L('staffA', '네, 있어요. 비밀번호는 여기 있어요.', 'Yes, there is. The password is here.'), 'What does she tell you?', ['Yes, and here’s the password', 'Yes, but it’s slow today', 'No, sorry']),
      reply('is-there.3', 'where-q', 'Ask where the restroom is.', say([['화장실이 어디예요?', 'Where’s the restroom?'], ['화장실 어디에 있어요?', 'Where is the restroom?']],
        ['(혹시|죄송하지만|저기요)? 화장실(이|은)? (어디예요|어디에 있어요|어디 있어요|어디죠|어디인가요|어디에요|어디에 있나요|어디 있나요)'],
        [trap('화장실(이|은)? 어디(야|에 있어)', 'register', 'With 요 for someone you don’t know.', '화장실이 어디예요?'), trap('화장실(이)? 있어요', 'understandable', 'That asks whether there is one. It’ll usually get you directions anyway.', '화장실이 어디예요?')], { pieces: ['화장실이', '어디예요'] })),
      hear('is-there.4', 'directions', L('staffA', '이 층에 있어요. 왼쪽이에요.', 'It’s on the second floor. On the left.'), 'Where do you go?', ['Second floor, on the left', 'Second floor, on the right', 'Downstairs, on the left'],
        note('Finding things', '왼쪽 left, 오른쪽 right, 위 above, 아래 below, 앞 in front, 뒤 behind, 옆 beside, 안 inside. 층 is floor: 일 층, 이 층, 삼 층. 에 있어요 is “is at”.', [['왼쪽에 있어요.', 'It’s on the left.'], ['은행 옆에 있어요.', 'It’s beside the bank.']])),
      aside('Back at the counter. You’d like a decaf.'),
      reply('is-there.5', 'have-q', 'Ask if they have decaf.', say([['디카페인 있어요?', 'Do you have decaf?'], ['혹시 디카페인 커피 있어요?', 'Do you have decaf coffee, by any chance?']],
        ['(혹시)? 디카페인 (커피)?(은|는|이|가|도)? (있어요|있나요|돼요|되나요|있습니까)'], [], { pieces: ['혹시', '디카페인', '있어요'] })),
      hear('is-there.6', 'have', L('staffA', '죄송해요, 디카페인은 없어요. 녹차는 있어요.', 'Sorry, there’s no decaf. We do have green tea.'), 'What can you have?', ['Green tea', 'Decaf coffee', 'Nothing at the moment'],
        note('은 / 는 for contrast', '디카페인은 없어요. 녹차는 있어요. The 은/는 says “decaf, no; green tea, yes”. It’s how Korean offers an alternative without a word for “but”.')),
      reply('is-there.7', 'juseyo', 'That sounds fine. Order it.', say([['그럼 녹차 주세요.', 'Green tea then, please.'], ['녹차 하나 주세요.', 'One green tea, please.']],
        ['(네|좋아요|괜찮아요)? (그럼|그러면)? 녹차(를|로)? (하나|한 잔)? (주세요|할게요|부탁해요|부탁드려요|마실게요|주시겠어요)'], [], { pieces: ['그럼', '녹차', '주세요'] }),
        note('그럼', '“In that case, then”. A small word that makes you sound like you’re in the conversation, not reciting.')),
      read('is-there.8', 'have', 'sign', L('staffA', '오늘은 빵이 없습니다. 죄송합니다.', 'No bread today. Sorry.'), 'A note on the bakery door. What does it say?', ['They’re out of bread today', 'Fresh bread today', 'Bread is half price today'],
        note('없습니다', 'The formal twin of 없어요. You’ll see -습니다 on signs and hear it in announcements. You only need to recognize it for now.')),
    ],
    outside: 'Shops that sell Korean groceries are good places for 혹시 … 있어요? It works even if the only word you know is the thing itself.',
    media: ['market'],
  },
];

export const items: Item[] = [
  {
    id: 'order-q', scene: 'coffee', can: 'Recognize “ready to order?”', form: '주문하시겠어요?', topics: ['food'],
    get: [
      get('order-q.g1', L('staffB', '주문 도와드릴까요?', 'Can I take your order?'), 'He’s at the counter, looking at you. Your turn to…', ['Order', 'Pay', 'Find a seat']),
      get('order-q.g2', L('staffA', '주문하신 라떼 나왔습니다.', 'Your latte is ready.'), 'She calls out. What’s happened?', ['The latte is ready', 'They’re out of lattes', 'Someone is ordering a latte']),
      get('order-q.g3', L('staffC', '뭐 드릴까요?', 'What can I get you?'), 'You sit down at a food stall. What does he ask?', ['What you’d like', 'How many you are', 'Whether you’re finished']),
    ],
    make: [],
  },
  {
    id: 'juseyo', scene: 'coffee', can: 'Ask for something', form: '… 주세요', topics: ['food', 'travel'],
    get: [
      get('juseyo.g1', L('passerA', '저기요, 여기 물 좀 주세요.', 'Excuse me, could we have some water?'), 'What does the next table want?', ['Water', 'The menu', 'The bill']),
      get('juseyo.g2', L('seoyeon', '김밥 하나랑 라면 하나 주세요.', 'One gimbap and one ramyeon, please.'), 'What did she order?', ['Gimbap and ramyeon', 'Two gimbap', 'Ramyeon and dumplings']),
    ],
    make: [
      make('juseyo.m1', 'In a restaurant, ask for water.', say([['물 주세요.', 'Water, please.'], ['여기 물 좀 주세요.', 'Could we have some water?']], ['(저기요|여기요|여기)? 물(을)? (좀|한 잔|하나|한 컵)? (주세요|주시겠어요|부탁드려요|부탁해요)'], [trap('물 줘', 'register', 'To staff, 주세요.', '물 주세요.')])),
      make('juseyo.m2', 'You’d like the menu.', say([['메뉴판 좀 주세요.', 'Could I have the menu, please?']], ['(저기요|여기요|혹시)? (메뉴판|메뉴)(을|를)? (좀)? (주세요|주시겠어요|부탁드려요|볼 수 있을까요)'])),
      make('juseyo.m3', 'At a bakery, ask for one croissant.', say([['크루아상 하나 주세요.', 'One croissant, please.']], ['(크루아상|크로와상)(을)? (하나|한 개)? (주세요|주시겠어요|할게요)', '이거 (하나)? 주세요'], [trap('하나 (크루아상|크로와상) 주세요', 'understandable', 'Thing first, then how many: 크루아상 하나.', '크루아상 하나 주세요.')])),
    ],
  },
  {
    id: 'count', scene: 'coffee', can: 'Say how many', form: '하나, 둘 · 한 잔, 두 개', topics: ['food', 'shopping'],
    get: [
      get('count.g1', L('staffA', '몇 분이세요?', 'How many of you?'), 'You walk into a restaurant. What does she ask?', ['How many people', 'What time it is', 'How long you’ll stay']),
      get('count.g2', L('passerA', '여기 맥주 세 병 주세요.', 'Three beers over here, please.'), 'How many beers?', ['Three', 'Two', 'Four']),
      get('count.g3', L('seoyeon', '사과 네 개 샀어요.', 'I bought four apples.'), 'How many apples?', ['Four', 'Three', 'Ten']),
    ],
    make: [
      make('count.m1', 'There are three of you.', say([['세 명이에요.', 'There are three of us.']], ['(세 명|세 사람|셋) (이에요|입니다|이요)'], [trap('삼 명(이에요|이요|입니다)?', 'understandable', 'People are counted with 하나, 둘, 셋, so 세 명.', '세 명이에요.'), trap('셋 명(이에요|이요)?', 'understandable', 'Before 명, 셋 becomes 세.', '세 명이에요.'), trap('세 분(이에요|이요|입니다)', 'understandable', '분 is the respectful counter she used for you. For your own group, 명.', '세 명이에요.')]), L('staffA', '몇 분이세요?', 'How many of you?')),
      make('count.m2', 'At the market, ask for five apples.', say([['사과 다섯 개 주세요.', 'Five apples, please.']], ['사과(를)? (다섯 개|다섯) (주세요|주시겠어요|살게요)'], [trap('사과 오 개 주세요', 'understandable', 'She’ll understand. Things are counted 하나, 둘, 셋, 넷, 다섯.', '사과 다섯 개 주세요.')])),
    ],
  },
  {
    id: 'hot-ice', scene: 'coffee', can: 'Follow “hot or iced?”', form: '따뜻한 거, 아이스', topics: ['food'],
    get: [
      get('hot-ice.g1', L('staffB', '아메리카노 핫으로 드릴까요?', 'Shall I make the americano hot?'), 'What’s he offering?', ['A hot americano', 'An iced americano', 'A large americano']),
      get('hot-ice.g2', L('jiwoo', '날씨가 더워서 아이스로 마실래요.', 'It’s hot out, so I’ll have mine iced.'), 'What will Jiwoo drink?', ['Something iced', 'Something hot', 'Just water']),
    ],
    make: [],
  },
  {
    id: 'choose', scene: 'coffee', can: 'Choose between things', form: '…(으)로 주세요',
    get: [get('choose.g1', L('minho', '저는 작은 걸로 할게요.', 'I’ll have the small one.'), 'Which one does he want?', ['The small one', 'The large one', 'Both'])],
    make: [
      make('choose.m1', 'You’d like the large one.', say([['큰 걸로 주세요.', 'The large one, please.']], ['(큰 걸로|큰 거로|큰 거|큰 사이즈로|라지로|큰 사이즈) (주세요|할게요|요|부탁해요)?', '큰 거(요)?'], [trap('네', 'offtopic', 'Which one, though? 큰 걸로 주세요.', '큰 걸로 주세요.')]), L('staffA', '사이즈는 어떤 걸로 드릴까요?', 'What size would you like?')),
      make('choose.m2', 'It’s freezing outside. Ask for yours hot.', say([['따뜻한 걸로 주세요.', 'Hot, please.']], ['(따뜻한 걸로|따뜻한 거로|따뜻한 거|핫으로|뜨거운 걸로|뜨거운 거) (주세요|할게요|요|부탁해요)?'], [trap('(아이스로|아이스) (주세요|요)?', 'offtopic', 'That’s iced, on a freezing day. Many Koreans would, in fact. Hot is 따뜻한 거.', '따뜻한 걸로 주세요.')]), L('staffB', '아이스예요, 따뜻한 거예요?', 'Iced, or hot?')),
    ],
  },
  {
    id: 'anything-else', scene: 'coffee', can: 'Recognize “anything else?”', form: '더 필요한 거 있으세요?', topics: ['food'],
    get: [
      get('anything-else.g1', L('staffC', '더 주문하실 거 있으세요?', 'Would you like to order anything else?'), 'What’s he asking?', ['Whether you’d like to order more', 'Whether you’ve finished', 'Whether it tastes good']),
      get('anything-else.g2', L('staffA', '봉투 필요하세요?', 'Do you need a bag?'), 'What does she want to know about a bag?', ['Need a bag', 'Have a bag', 'Dropped your bag']),
    ],
    make: [],
  },
  {
    id: 'no-thanks', scene: 'coffee', can: 'Turn something down kindly', form: '아니요, 괜찮아요',
    get: [
      get('no-thanks.g1', L('jiwoo', '저는 괜찮아요. 많이 먹었어요.', 'I’m fine, thanks. I’ve eaten plenty.'), 'You offer Jiwoo more cake. What’s her answer?', ['No, thank you', 'Yes, please', 'A small piece']),
    ],
    make: [
      make('no-thanks.m1', 'You brought your own bag. Say no politely.', say([['아니요, 괜찮아요.', 'No, thank you.']], ['(아니요|아뇨)? (괜찮아요|괜찮습니다|필요 없어요|됐어요|가방 있어요|봉투 있어요|없어도 돼요)', '아니요|아뇨']), L('staffB', '봉투 필요하세요?', 'Do you need a bag?')),
      make('no-thanks.m2', 'You’re full. Turn down the last dumpling.', say([['괜찮아요. 배불러요.', 'I’m fine, I’m full.'], ['아니요, 많이 먹었어요.', 'No, I’ve had plenty.']], ['(아니요|아뇨|저는)? (괜찮아요|괜찮습니다)? (배불러요|많이 먹었어요|배가 불러요|잘 먹었어요|잘 먹었습니다)?', '(아니요|아뇨) (배불러요|많이 먹었어요)', '배불러요']), L('seoyeon', '만두 하나 더 드세요!', 'Have another dumpling!')),
    ],
  },
  {
    id: 'here-togo', scene: 'here', can: 'Recognize “here or to go?”', form: '드시고 가세요? / 포장이세요?', topics: ['food'],
    get: [
      get('here-togo.g1', L('staffC', '포장이세요?', 'Is it to go?'), 'What did he ask?', ['Whether it’s to go', 'Whether you’re in line', 'Whether you’d like a receipt']),
      get('here-togo.g2', L('staffA', '여기서 드시나요, 아니면 포장해 드릴까요?', 'Are you eating here, or shall I pack it for you?'), 'What are you choosing between?', ['Eating here, or taking it to go', 'Sitting inside, or outside', 'One bag, or two']),
      get('here-togo.g3', L('staffB', '드시고 가실 거예요?', 'Will you be having it here?'), 'What does he want to know?', ['Whether you’re eating in', 'Whether you’re coming back', 'Whether you’re on your own']),
      get('here-togo.g4', L('staffA', '포장 주문은 이쪽입니다.', 'To-go orders this way, please.'), 'Who should go to that counter?', ['People getting food to go', 'People eating in', 'People who’ve booked'], 'sign'),
    ],
    make: [],
  },
  {
    id: 'stay', scene: 'here', can: 'Say you’re staying', form: '먹고 갈게요', topics: ['food'],
    get: [get('stay.g1', L('doyun', '저는 커피 마시고 갈게요. 먼저 가세요.', 'I’ll have a coffee before I go. You go ahead.'), 'What’s Doyun going to do?', ['Stay for a coffee', 'Leave with you', 'Take his coffee to go'])],
    make: [
      make('stay.m1', 'You want to eat your ramyeon at the counter by the window.', say([['여기서 먹을게요.', 'I’ll eat here.'], ['먹고 갈게요.', 'I’ll have it here.']], ['(네)? (여기서|여기에서|매장에서)? (먹고 갈게요|먹을게요|먹고 가요|먹어요|먹을 거예요|먹고 갈 거예요)', '(네)? 여기서요'], [trap('.*드시고 (갈게요|가요)|.*드실게요', 'wrong', '드시다 is for other people. For yourself, 먹다.', '먹고 갈게요.')]), L('staffB', '포장해 드릴까요?', 'Shall I pack it for you?')),
      make('stay.m2', 'You’ve ordered tea and you’re staying.', say([['마시고 갈게요.', 'I’ll drink it here.'], ['네, 여기서 마실게요.', 'Yes, I’ll have it here.']], ['(네)? (여기서|여기에서|매장에서)? (마시고 갈게요|마실게요|먹고 갈게요|먹을게요|마시고 가요|마실 거예요)', '네'], [trap('.*드시고 (갈게요|가요)|.*드실게요', 'wrong', 'She honors you with 드시고. You answer with 마시고 or 먹고.', '마시고 갈게요.')]), L('staffA', '드시고 가세요?', 'Will you be having it here?')),
    ],
  },
  {
    id: 'takeout', scene: 'here', can: 'Ask for it to go', form: '포장해 주세요', topics: ['food'],
    get: [get('takeout.g1', L('jiwoo', '남은 거 포장해 주세요.', 'Please pack up what’s left.'), 'You’ve finished eating. What does Jiwoo ask for?', ['The leftovers packed', 'The bill', 'Another portion'])],
    make: [
      make('takeout.m1', 'Call a restaurant and order one bibimbap to collect.', say([['비빔밥 하나 포장해 주세요.', 'One bibimbap to go, please.'], ['비빔밥 하나 포장할게요.', 'One bibimbap to go.']], ['(안녕하세요)? 비빔밥 (하나|한 개|한 그릇)? (포장해 주세요|포장할게요|포장이요|포장 부탁드려요|포장 부탁드립니다|포장으로 주세요|포장 돼요)'], [trap('.*포장 주세요', 'understandable', 'They’ll follow. 포장해 주세요 is how it’s said.', '비빔밥 하나 포장해 주세요.')]), L('staffC', '네, 한강식당입니다.', 'Hello, Hangang Restaurant.')),
      make('takeout.m2', 'You’re catching a train. Ask for your order to go.', say([['포장이요.', 'To go.'], ['포장해 주세요.', 'To go, please.']], ['포장(으로)? (해 주세요|할게요|이에요|이요|부탁해요|부탁드려요)', '(가져갈게요|가지고 갈게요|들고 갈게요|테이크아웃이요)'], [trap('네', 'offtopic', 'Yes to which one? 포장이요.', '포장이요.'), trap('포장 주세요', 'understandable', '포장 is something people do, so 포장해 주세요.', '포장해 주세요.')]), L('staffB', '드시고 가세요, 포장이세요?', 'For here, or to go?')),
    ],
  },
  {
    id: 'both', scene: 'here', can: 'Ask for two things to be handled differently', form: '하나는 …, 하나는 …', topics: ['food'],
    get: [get('both.g1', L('seoyeon', '하나는 제 거고, 하나는 언니 거예요.', 'One’s mine and one’s my sister’s.'), 'Who are the two for?', ['Her and her older sister', 'Both for her', 'Both for her sister'])],
    make: [make('both.m1', 'Order two coffees, one hot and one iced.', say([['하나는 따뜻한 거, 하나는 아이스로 주세요.', 'One hot, one iced, please.']], ['(하나는|한 잔은) (따뜻한 거|따뜻한 걸로|핫으로|아이스로|아이스) (주시고|하고|주세요|이고)? (그리고)? (하나는|한 잔은|다른 하나는) (따뜻한 거|따뜻한 걸로|핫으로|아이스로|아이스) (주세요|요|할게요|부탁해요)', '(따뜻한 거|핫) 하나 (하고|랑)? 아이스 하나 (주세요|요)', '아이스 하나 (하고|랑)? (따뜻한 거|핫) 하나 (주세요|요)']), L('staffA', '두 잔 다 아이스로 드릴까요?', 'Shall I make both iced?'))],
  },
  {
    id: 'how-much', scene: 'pay', can: 'Ask the price', form: '얼마예요?', topics: ['shopping', 'travel'],
    get: [get('how-much.g1', L('passerA', '저기요, 이 귤 한 봉지에 얼마예요?', 'Excuse me, how much is a bag of these tangerines?'), 'What does the other customer ask?', ['The price of a bag', 'Whether they’re sweet', 'Where they’re grown'])],
    make: [
      make('how-much.m1', 'At a market, ask how much these strawberries cost.', say([['이 딸기 얼마예요?', 'How much are these strawberries?'], ['딸기 얼마예요?', 'How much are the strawberries?']], ['(이거|이건|이 딸기|딸기|이 딸기는|딸기는|저기요)? (한 팩에)? (얼마예요|얼마입니까|얼마죠|얼마인가요|얼마에요)'], [trap('.*얼마(야)?', 'register', 'With 예요 for someone you don’t know.', '얼마예요?')])),
      make('how-much.m2', 'Three pairs of socks. Ask what it comes to altogether.', say([['다 해서 얼마예요?', 'How much is it altogether?']], ['(다 해서|전부|모두|다|세 개|이거 다|전부 다) (얼마예요|얼마입니까|얼마죠)', '얼마예요'])),
    ],
  },
  {
    id: 'won', scene: 'pay', can: 'Catch a price', form: '천 · 만', topics: ['shopping'],
    get: [
      get('won.g1', L('staffA', '사천오백 원입니다.', 'That’s 4,500 won.'), 'How much is the coffee?', ['4,500 won', '45,000 won', '5,400 won']),
      get('won.g2', L('staffB', '삼만 원이에요.', 'It’s 30,000 won.'), 'How much?', ['30,000 won', '3,000 won', '13,000 won']),
      get('won.g3', L('staffC', '만 이천 원인데, 만 원만 주세요.', 'It’s 12,000, but just give me 10,000.'), 'What do you actually pay?', ['10,000 won', '12,000 won', '2,000 won']),
      get('won.g4', L('seoyeon', '택시비가 팔천칠백 원 나왔어요.', 'The taxi came to 8,700 won.'), 'What did the taxi cost?', ['8,700 won', '7,800 won', '87,000 won']),
      get('won.g5', L('staffA', '모두 육천구백 원입니다.', 'That’s 6,900 won in all.'), 'What’s the total?', ['6,900 won', '9,600 won', '69,000 won']),
    ],
    make: [
      make('won.m1', 'A friend asks what your lunch cost. It was 9,000 won.', say([['구천 원이에요.', 'It’s 9,000 won.'], ['구천 원이었어요.', 'It was 9,000 won.']], ['(점심)? 구천 원 (이에요|이었어요|요|이요|냈어요|나왔어요)'], [trap('아홉 천 원.*', 'understandable', 'Money uses the other numbers: 일, 이, 삼 … 구.', '구천 원이에요.')]), L('jiwoo', '점심 얼마였어요?', 'How much was lunch?')),
    ],
  },
  {
    id: 'take-this', scene: 'pay', can: 'Say you’ll take it', form: '이걸로 할게요', topics: ['shopping'],
    get: [get('take-this.g1', L('seoyeon', '음, 저는 파란색으로 할게요.', 'Hmm, I’ll take the blue one.'), 'Which one is she buying?', ['The blue one', 'The red one', 'Neither'])],
    make: [make('take-this.m1', 'You’ve tried on two jackets. You want this one.', say([['이걸로 할게요.', 'I’ll take this one.'], ['이거 주세요.', 'This one, please.']], ['(저는)? (이거|이걸|이걸로|이 재킷|이 재킷으로) (주세요|할게요|살게요)']), L('staffA', '어떤 걸로 하시겠어요?', 'Which one would you like?'))],
  },
  {
    id: 'pay-q', scene: 'pay', can: 'Recognize payment questions', form: '결제 도와드릴게요', topics: ['shopping'],
    get: [
      get('pay-q.g1', L('staffA', '카드로 결제하시겠어요?', 'Would you like to pay by card?'), 'What is she asking?', ['Whether you’re paying by card', 'Whether you want your card back', 'Whether you have a loyalty card']),
      get('pay-q.g2', L('staffB', '카드 여기 꽂아 주세요.', 'Please insert your card here.'), 'What should you do?', ['Put your card in the reader', 'Sign here', 'Take your card back']),
    ],
    make: [],
  },
  {
    id: 'by-card', scene: 'pay', can: 'Say how you’ll pay', form: '카드로 할게요', topics: ['shopping'],
    get: [get('by-card.g1', L('minho', '저는 현금으로 낼게요.', 'I’ll pay in cash.'), 'How is he paying?', ['In cash', 'By card', 'He isn’t, you are'])],
    make: [
      make('by-card.m1', 'You only have a card. Check that it’s all right before you order.', say([['카드 돼요?', 'Do you take cards?']], ['(혹시|여기)? 카드(도|로)? (돼요|되나요|받으세요|가능해요|결제 돼요|결제 되나요)'], [trap('카드 (되세요|있으세요)', 'understandable', 'Close. The card isn’t a person, so it doesn’t need the respectful 세: 카드 돼요?', '카드 돼요?')])),
      make('by-card.m2', 'Pay by card.', say([['카드로 할게요.', 'By card, please.']], ['카드(로)? (할게요|결제할게요|계산할게요|요|낼게요|해 주세요)', '카드(요|이요)']), L('staffA', '현금이세요, 카드세요?', 'Cash, or card?')),
    ],
  },
  {
    id: 'receipt', scene: 'pay', can: 'Recognize “receipt?”', form: '영수증 드릴까요?', topics: ['shopping'],
    get: [get('receipt.g1', L('staffA', '영수증은 버려 드릴까요?', 'Shall I throw away the receipt for you?'), 'What does she offer?', ['To throw the receipt away', 'To print the receipt', 'To email the receipt'])],
    make: [make('receipt.m1', 'You need the receipt for work. Ask for it.', say([['영수증 주세요.', 'The receipt, please.']], ['(네)? 영수증(은|을|도)? (좀)? (주세요|주시겠어요|필요해요|부탁드려요)', '네 주세요']))],
  },
  {
    id: 'have-q', scene: 'is-there', can: 'Ask whether there is something', form: '혹시 … 있어요?', topics: ['travel', 'shopping'],
    get: [get('have-q.g1', L('minho', '혹시 우산 있어요?', 'Do you have an umbrella, by any chance?'), 'It’s starting to rain. What does he ask?', ['Whether you have an umbrella', 'Whether it’s raining', 'Whether you’re cold'])],
    make: [
      make('have-q.m1', 'In a shop, ask whether they have batteries.', say([['혹시 건전지 있어요?', 'Do you have batteries?'], ['건전지 있어요?', 'Do you have batteries?']], ['(혹시|저기요)? 건전지(는|도)? (있어요|있나요|있습니까|팔아요)'])),
      make('have-q.m2', 'Ask Jiwoo whether she has time tomorrow.', say([['내일 시간 있어요?', 'Do you have time tomorrow?']], ['(지우 씨)? (혹시)? 내일 시간(이)? (있어요|돼요|괜찮아요|되세요|있으세요)'], [trap('내일 시간 있어', 'register', 'With 요, unless you’re close.', '내일 시간 있어요?')])),
    ],
  },
  {
    id: 'have', scene: 'is-there', can: 'Follow “there is” and “there isn’t”', form: '있어요 / 없어요',
    get: [
      get('have.g1', L('staffB', '빨간색은 없고, 파란색은 있어요.', 'There’s no red, but there is blue.'), 'Which color could you buy?', ['Blue', 'Red', 'Either']),
      get('have.g2', L('jiwoo', '냉장고에 아무것도 없어요.', 'There’s nothing in the fridge.'), 'What’s in Jiwoo’s fridge?', ['Nothing', 'Everything you need', 'Some leftovers']),
    ],
    make: [make('have.m1', 'You do have one. Tell him.', say([['네, 있어요.', 'Yes, I do.']], ['(네)? (우산|하나)? (있어요|있습니다)', '네 (하나|두 개) 있어요', '네 여기(요| 있어요)?'], [trap('네 있으세요', 'wrong', '있으세요 is for someone else. You: 있어요.', '네, 있어요.')]), L('passerA', '혹시 우산 있으세요?', 'Do you have an umbrella, by any chance?'))],
  },
  {
    id: 'where-q', scene: 'is-there', can: 'Ask where something is', form: '… 어디예요?', topics: ['travel'],
    get: [get('where-q.g1', L('passerB', '저기요, 여기 버스 정류장이 어디예요?', 'Excuse me, where’s the bus stop here?'), 'A stranger stops you. What is she looking for?', ['The bus stop', 'The subway', 'The bus driver'])],
    make: [
      make('where-q.m1', 'Ask a passer-by where the subway station is.', say([['지하철역이 어디예요?', 'Where’s the subway station?']], ['(저기요|죄송하지만|실례합니다|혹시)? 지하철역(이|은)? (어디예요|어디에 있어요|어디 있어요|어디죠|어디인가요|어디에요)'], [trap('.*어디(야|에 있어)', 'register', 'With 요 for a stranger.', '지하철역이 어디예요?')])),
      make('where-q.m2', 'You’re meeting Doyun and can’t see him. Ask where he is.', say([['도윤 씨, 지금 어디예요?', 'Doyun, where are you now?']], ['(도윤 씨)? (지금)? (어디예요|어디에 있어요|어디 있어요|어디세요|어디 계세요|어디에요)'])),
    ],
  },
  {
    id: 'directions', scene: 'is-there', can: 'Follow simple directions', form: '왼쪽 · 오른쪽 · 이 층', topics: ['travel'],
    get: [
      get('directions.g1', L('passerA', '쭉 가다가 오른쪽으로 가세요.', 'Go straight, then go right.'), 'Which way, at the end?', ['Right', 'Left', 'Straight on']),
      get('directions.g2', L('staffA', '화장실은 계단 옆에 있어요.', 'The restroom is beside the stairs.'), 'Where’s the restroom?', ['Beside the stairs', 'Upstairs', 'Behind the counter']),
      get('directions.g3', L('staffB', '지하 일 층으로 내려가세요.', 'Go down to the first basement level.'), 'Where do you go?', ['Down one floor', 'Up one floor', 'Out of the front door']),
    ],
    make: [make('directions.m1', 'Someone asks you for the elevator. It’s on the left.', say([['왼쪽에 있어요.', 'It’s on the left.']], ['(엘리베이터는)? (저기)? 왼쪽(에 있어요|이에요|으로 가세요|에 있습니다|이요)']), L('passerB', '엘리베이터가 어디예요?', 'Where’s the elevator?'))],
  },
];

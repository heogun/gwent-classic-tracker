export default {
  rule:{
    spy:'상대 전열에 놓고 내 덱에서 카드 2장을 뽑습니다.',
    bond:'같은 전열에서 이름이 같은 유대 부대 수만큼 각 부대의 위력을 곱합니다.',
    morale:'같은 전열의 다른 일반 부대에 위력 1을 더합니다.',
    horn:'해당 전열의 일반 부대 위력을 두 배로 만듭니다. 중첩되지 않으며 뿔나팔을 제공한 부대 자신은 제외합니다.',
    medic:'버린 더미에서 되돌릴 수 있는 일반 부대 1장을 골라 즉시 사용합니다.',
    agile:'근접 또는 원거리 전열을 선택해 배치합니다.',
    decoy:'내 전장의 일반 부대 1장을 손으로 가져옵니다.',
    burn:'양쪽 전장 전체에서 현재 위력이 가장 높은 일반 부대를 모두 버립니다.',
    laneBurn:'맞은편 전열의 위력 합계가 10 이상이면 그 전열에서 가장 강한 일반 부대를 모두 버립니다.',
    frost:'양쪽의 근접 일반 부대 기본 위력을 1로 바꿉니다.',
    fog:'양쪽의 원거리 일반 부대 기본 위력을 1로 바꿉니다.',
    rain:'양쪽의 공성 일반 부대 기본 위력을 1로 바꿉니다.',
    storm:'양쪽의 원거리와 공성 일반 부대 기본 위력을 1로 바꿉니다.',
    clear:'활성화된 날씨를 모두 제거합니다.',
    brew:'해당 전열의 광전사를 변신시킵니다.',
    hero:'영웅은 다른 카드의 효과를 받지 않습니다.'
  },
  otherFaction:'내 덱 실험에서는 다른 진영을 선택하세요. 같은 진영끼리의 기록이 섞이는 것을 방지합니다.',
  play:'대전',myDeck:'내 덱',configureDeck:'덱 구성',collection:'보유 카드',vsBot:'AI 대전',vsFriend:'친구 대전',resetDeck:'스타터 복원',fillDeck:'추천 덱',replace:'현재 진영의 덱 구성을 교체할까요?',chooseFaction:'진영 변경',changeLeader:'지휘관 변경',totalPower:'총 위력',deckUnits:'부대 {n} / 22+',deckSpecials:'특수 {n} / 10',deckPower:'위력 {n}',deckGuide:'영웅 포함 부대 22장 이상 · 특수 10장 이하 · 지휘관 1장',chooseDeck:'진영마다 덱이 자동 저장됩니다.',deckError:'덱 구성을 확인하세요. 부대 22장 이상, 특수 10장 이하가 필요합니다.',deckCount:'{n}장',botDeck:'AI 덱',opFaction:'상대 진영',savedDeck:'저장한 덱',start:'대전 시작',useImages:'이미지 불러오기',filesGuide:'직접 보유한 카드 이미지를 선택하세요. 파일명은 NOR021.jpg 또는 MON038-1_3.webp처럼 카드 번호로 지정합니다. 같은 카드의 사본에는 같은 그림을 사용합니다. 이 탭을 닫거나 새로고침하면 초기화됩니다.',loaded:'{n}개 이미지를 적용했습니다.',aboutAI:'AI는 공개된 전장과 손패 수를 보고 플레이합니다. 상대 진영과 사용할 덱을 선택하세요.',
  first:'선공을 정하세요',startFirst:'내가 선공',startSecond:'상대가 선공',swap:'시작 패 교체',redraw:'교체하기',swapInfo:'카드를 한 장씩 최대 두 장까지 교체할 수 있습니다. 남은 횟수 {n}회',ready:'교체 완료',hand:'내 손패',opponent:'상대',you:'나',playCard:'카드 사용',tapHint:'손패에서 카드를 골라 사용하세요.',turn:'내 차례',theirTurn:'상대 차례',thinking:'AI가 수를 고르는 중입니다.',pass:'패스',passed:'패스함',passAsk:'이 라운드에서는 더 이상 행동할 수 없습니다. 패스할까요?',leave:'나가기',quit:'대전을 종료하고 덱 구성으로 돌아갈까요?',backDeck:'덱 구성으로',matchLog:'대전 기록',noMoves:'아직 사용한 카드가 없습니다.',grave:'버린 카드',deckLeft:'덱 {n}장',handLeft:'손패 {n}장',revive:'부활할 전열 선택',medic:'의무병으로 되돌릴 부대 선택',discard:'버릴 카드 선택',fetch:'덱에서 가져올 카드 선택',selectMove:'행동 선택',noAction:'현재 사용할 수 있는 대상이 없습니다.',spent:'능력 사용 완료 또는 지속 효과',scouted:'정찰로 확인한 카드',winMatch:'승리',lossMatch:'패배',roundScore:'{a} 대 {b}',active:'진행 중',effects:'전열 효과',playAgain:'한 판 더',inspect:'카드 확인',nothing:'비어 있습니다.',enemy:'상대 진영',addOne:'{name} 추가',removeOne:'{name} 빼기',leaderGo:'능력 사용',reveal:'정찰',roundChange:'{n}라운드 종료 · {a} 대 {b}',
  create:'방 만들기',join:'참가하기',invite:'친구 초대',roomCode:'방 코드',copyInvite:'초대 링크 복사',copied:'초대 링크를 복사했습니다.',invalidCode:'초대 링크나 9자리 방 코드를 입력하세요.',linkHint:'상대방도 덱을 구성한 후 링크나 방 코드로 참가합니다. 초대는 신뢰하는 친구에게만 보내세요.',privacy:'PeerJS로 연결하고 방장이 경기를 진행합니다. 참가자의 덱 정보가 방장에게 전달됩니다. 두 사람 모두 대전 중에 탭을 열어 두세요.',waiting:'친구의 참가를 기다리고 있습니다.',connecting:'연결 중…',connected:'연결됨',missing:'방을 찾지 못했습니다. 방 코드와 방장의 접속을 확인하세요.',disconnected:'연결이 끊겼습니다. 친구의 재접속을 기다리는 중입니다.',networkError:'연결할 수 없습니다. 네트워크를 확인하고 다시 시도하세요.',busy:'이미 다른 친구가 참가한 방입니다.',left:'친구가 방을 나갔습니다.',retry:'다시 연결',pending:'상대 기기와 동기화 중…',joinPrompt:'초대받은 방 {code}',online:'온라인',offline:'AI',unavailable:'이 기기에서 사용할 수 없는 기능입니다.',
  human:'내 실전 기록',humanHelp:'이 기기에서 직접 끝낸 대전의 내 덱만 집계합니다. AI 상대와 친구 상대 기록은 따로 저장됩니다.',versusBot:'내 기록 · AI전',versusPeer:'내 기록 · 친구전',noGames:'아직 끝까지 플레이한 대전이 없습니다.',uncertainty:'덱 승률 95% 신뢰구간',versusSaved:'내 덱 실험',analysisHint:'저장된 덱을 고정하고 상대 AI의 변형 덱과 대전합니다. 진영을 선택하세요.',estimate:'AI 추정치',pilot:'내 대전',summaryHuman:'{n}판 · 무승부 {draws}판',strategy:'전략형 AI',single:'직접 대전',guestName:'참가자',hostName:'방장',
  duelHelp:[
    ['덱 구성','진영 이름과 지휘관을 눌러 선택하세요. 보유 카드의 +와 −로 수량을 바꿉니다. 덱은 진영별로 자동 저장됩니다.'],
    ['대전 시작','AI 대전이나 친구 대전을 선택하세요. 친구와는 방장이 초대 링크 또는 방 코드를 전달하고 상대가 참가합니다. 인터넷 연결을 유지해 주세요.'],
    ['카드 사용','시작 패를 최대 2장 교체한 뒤 손패 카드를 고르고 전열이나 대상을 선택합니다. 전장 위 카드를 누르면 정보를 볼 수 있습니다. 지휘관의 능력도 한 차례를 사용합니다.'],
    ['패스와 승리','패스하면 그 라운드에서 더 이상 행동할 수 없습니다. 양쪽이 패스하면 점수가 낮은 쪽이 보석을 잃습니다. 동점이면 양쪽이 보석을 잃고, 닐프가드 제국은 동점에 승리합니다. 마지막 보석을 잃으면 패배합니다.']
  ]
}

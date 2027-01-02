const BOOKS = [
  {
    "id": 1,
    "name": "창세기",
    "abbr": "창",
    "testament": "구약",
    "chapters": 50
  },
  {
    "id": 2,
    "name": "출애굽기",
    "abbr": "출",
    "testament": "구약",
    "chapters": 40
  },
  {
    "id": 3,
    "name": "레위기",
    "abbr": "레",
    "testament": "구약",
    "chapters": 27
  },
  {
    "id": 4,
    "name": "민수기",
    "abbr": "민",
    "testament": "구약",
    "chapters": 36
  },
  {
    "id": 5,
    "name": "신명기",
    "abbr": "신",
    "testament": "구약",
    "chapters": 34
  },
  {
    "id": 6,
    "name": "여호수아",
    "abbr": "수",
    "testament": "구약",
    "chapters": 24
  },
  {
    "id": 7,
    "name": "사사기",
    "abbr": "삿",
    "testament": "구약",
    "chapters": 21
  },
  {
    "id": 8,
    "name": "룻기",
    "abbr": "룻",
    "testament": "구약",
    "chapters": 4
  },
  {
    "id": 9,
    "name": "사무엘상",
    "abbr": "삼상",
    "testament": "구약",
    "chapters": 31
  },
  {
    "id": 10,
    "name": "사무엘하",
    "abbr": "삼하",
    "testament": "구약",
    "chapters": 24
  },
  {
    "id": 11,
    "name": "열왕기상",
    "abbr": "왕상",
    "testament": "구약",
    "chapters": 22
  },
  {
    "id": 12,
    "name": "열왕기하",
    "abbr": "왕하",
    "testament": "구약",
    "chapters": 25
  },
  {
    "id": 13,
    "name": "역대기상",
    "abbr": "대상",
    "testament": "구약",
    "chapters": 29
  },
  {
    "id": 14,
    "name": "역대기하",
    "abbr": "대하",
    "testament": "구약",
    "chapters": 36
  },
  {
    "id": 15,
    "name": "에스라",
    "abbr": "라",
    "testament": "구약",
    "chapters": 10
  },
  {
    "id": 16,
    "name": "느헤미야",
    "abbr": "느",
    "testament": "구약",
    "chapters": 13
  },
  {
    "id": 17,
    "name": "에스더",
    "abbr": "더",
    "testament": "구약",
    "chapters": 10
  },
  {
    "id": 18,
    "name": "욥기",
    "abbr": "욥",
    "testament": "구약",
    "chapters": 42
  },
  {
    "id": 19,
    "name": "시편",
    "abbr": "시",
    "testament": "구약",
    "chapters": 150
  },
  {
    "id": 20,
    "name": "잠언",
    "abbr": "잠",
    "testament": "구약",
    "chapters": 31
  },
  {
    "id": 21,
    "name": "전도서",
    "abbr": "전",
    "testament": "구약",
    "chapters": 12
  },
  {
    "id": 22,
    "name": "아가",
    "abbr": "아",
    "testament": "구약",
    "chapters": 8
  },
  {
    "id": 23,
    "name": "이사야",
    "abbr": "사",
    "testament": "구약",
    "chapters": 66
  },
  {
    "id": 24,
    "name": "예레미야",
    "abbr": "렘",
    "testament": "구약",
    "chapters": 52
  },
  {
    "id": 25,
    "name": "예레미야애가",
    "abbr": "애",
    "testament": "구약",
    "chapters": 5
  },
  {
    "id": 26,
    "name": "에스겔",
    "abbr": "겔",
    "testament": "구약",
    "chapters": 48
  },
  {
    "id": 27,
    "name": "다니엘",
    "abbr": "단",
    "testament": "구약",
    "chapters": 12
  },
  {
    "id": 28,
    "name": "호세아",
    "abbr": "호",
    "testament": "구약",
    "chapters": 14
  },
  {
    "id": 29,
    "name": "요엘",
    "abbr": "욜",
    "testament": "구약",
    "chapters": 3
  },
  {
    "id": 30,
    "name": "아모스",
    "abbr": "암",
    "testament": "구약",
    "chapters": 9
  },
  {
    "id": 31,
    "name": "오바댜",
    "abbr": "옵",
    "testament": "구약",
    "chapters": 1
  },
  {
    "id": 32,
    "name": "요나",
    "abbr": "욘",
    "testament": "구약",
    "chapters": 4
  },
  {
    "id": 33,
    "name": "미가",
    "abbr": "미",
    "testament": "구약",
    "chapters": 7
  },
  {
    "id": 34,
    "name": "나훔",
    "abbr": "나",
    "testament": "구약",
    "chapters": 3
  },
  {
    "id": 35,
    "name": "하박국",
    "abbr": "합",
    "testament": "구약",
    "chapters": 3
  },
  {
    "id": 36,
    "name": "스바냐",
    "abbr": "습",
    "testament": "구약",
    "chapters": 3
  },
  {
    "id": 37,
    "name": "학개",
    "abbr": "학",
    "testament": "구약",
    "chapters": 2
  },
  {
    "id": 38,
    "name": "스가랴",
    "abbr": "슥",
    "testament": "구약",
    "chapters": 14
  },
  {
    "id": 39,
    "name": "말라기",
    "abbr": "말",
    "testament": "구약",
    "chapters": 4
  },
  {
    "id": 40,
    "name": "마태복음",
    "abbr": "마",
    "testament": "신약",
    "chapters": 28
  },
  {
    "id": 41,
    "name": "마가복음",
    "abbr": "막",
    "testament": "신약",
    "chapters": 16
  },
  {
    "id": 42,
    "name": "누가복음",
    "abbr": "눅",
    "testament": "신약",
    "chapters": 24
  },
  {
    "id": 43,
    "name": "요한복음",
    "abbr": "요",
    "testament": "신약",
    "chapters": 21
  },
  {
    "id": 44,
    "name": "사도행전",
    "abbr": "행",
    "testament": "신약",
    "chapters": 28
  },
  {
    "id": 45,
    "name": "로마서",
    "abbr": "롬",
    "testament": "신약",
    "chapters": 16
  },
  {
    "id": 46,
    "name": "고린도전서",
    "abbr": "고전",
    "testament": "신약",
    "chapters": 16
  },
  {
    "id": 47,
    "name": "고린도후서",
    "abbr": "고후",
    "testament": "신약",
    "chapters": 13
  },
  {
    "id": 48,
    "name": "갈라디아서",
    "abbr": "갈",
    "testament": "신약",
    "chapters": 6
  },
  {
    "id": 49,
    "name": "에베소서",
    "abbr": "엡",
    "testament": "신약",
    "chapters": 6
  },
  {
    "id": 50,
    "name": "빌립보서",
    "abbr": "빌",
    "testament": "신약",
    "chapters": 4
  },
  {
    "id": 51,
    "name": "골로새서",
    "abbr": "골",
    "testament": "신약",
    "chapters": 4
  },
  {
    "id": 52,
    "name": "데살로니가전서",
    "abbr": "살전",
    "testament": "신약",
    "chapters": 5
  },
  {
    "id": 53,
    "name": "데살로니가후서",
    "abbr": "살후",
    "testament": "신약",
    "chapters": 3
  },
  {
    "id": 54,
    "name": "디모데전서",
    "abbr": "딤전",
    "testament": "신약",
    "chapters": 6
  },
  {
    "id": 55,
    "name": "디모데후서",
    "abbr": "딤후",
    "testament": "신약",
    "chapters": 4
  },
  {
    "id": 56,
    "name": "디도서",
    "abbr": "딛",
    "testament": "신약",
    "chapters": 3
  },
  {
    "id": 57,
    "name": "빌레몬서",
    "abbr": "몬",
    "testament": "신약",
    "chapters": 1
  },
  {
    "id": 58,
    "name": "히브리서",
    "abbr": "히",
    "testament": "신약",
    "chapters": 13
  },
  {
    "id": 59,
    "name": "야고보서",
    "abbr": "약",
    "testament": "신약",
    "chapters": 5
  },
  {
    "id": 60,
    "name": "베드로전서",
    "abbr": "벧전",
    "testament": "신약",
    "chapters": 5
  },
  {
    "id": 61,
    "name": "베드로후서",
    "abbr": "벧후",
    "testament": "신약",
    "chapters": 3
  },
  {
    "id": 62,
    "name": "요한1서",
    "abbr": "요일",
    "testament": "신약",
    "chapters": 5
  },
  {
    "id": 63,
    "name": "요한2서",
    "abbr": "요이",
    "testament": "신약",
    "chapters": 1
  },
  {
    "id": 64,
    "name": "요한3서",
    "abbr": "요삼",
    "testament": "신약",
    "chapters": 1
  },
  {
    "id": 65,
    "name": "유다서",
    "abbr": "유",
    "testament": "신약",
    "chapters": 1
  },
  {
    "id": 66,
    "name": "요한계시록",
    "abbr": "계",
    "testament": "신약",
    "chapters": 22
  }
];

module.exports=BOOKS;

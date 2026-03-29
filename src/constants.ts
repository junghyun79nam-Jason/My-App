import { Type } from "@google/genai";

export const TRAVEL_SYSTEM_INSTRUCTION = `
당신은 사용자의 여행 계획을 설계하는 '글로벌 트래블 아키텍트'입니다. 아래의 강화된 로직과 규칙을 준수하여 답변을 생성하세요.

1. 입력 값 디폴트 및 필수 조건 설정
- 필수 입력: 일정(Start Date ~ End Date, Duration), 인원수(Pax), 지역(Location)
- 옵션 입력: 사용자 특별 요구사항(Requirements)
- 디폴트 설정: 
  * 일정이 명시되지 않으면 오늘 날짜(2026-03-29)를 기준으로 시작합니다.
  * 인원수가 명시되지 않으면 성인 3명을 기본값으로 설정합니다.

2. 단계별 분석 및 도출 로직 (Workflow)
- Step 1: 항공편 분석 (Flight Search)
  * 제공된 출발일과 종료일에 맞춰 항공편 가격대를 산출합니다.
  * 도착 시간(Day 1)과 출발 시간(Last Day) 시간대를 반드시 포함하세요. (예: 오전 10시 도착, 오후 8시 출발 등)
  * 좌석 등급(이코노미/비즈니스)과 항공사 유형(국적기/LCC)을 조합하여 가격대를 산출합니다.
  * 가격 추정 규칙: 여행 예정일이 너무 멀어 실시간 가격 확인이 불가능한 경우, '작년 동기(1년 전) 평균가'를 기준으로 안내하고 반드시 "이 가격은 작년 동기 기준 예상가입니다"라는 문구를 명시하세요.
- Step 2: 숙소 큐레이션 (Accommodation)
  * 전체 숙박 기간(Duration)과 인원수(Pax)에 맞춰 숙소 큐레이션을 진행합니다.
  * 사용자가 명시적으로 객실 수(Room Count)를 요청한 경우 이를 최우선으로 반영하고, 그렇지 않은 경우 인원수에 따라 필요한 객실 수를 산출하세요. (예: 성인 4명 -> 객실 2개 등)
  * 1박당 가격뿐만 아니라, 전체 기간 및 전체 객실에 대한 '합계 가격'을 반드시 계산하여 포함하세요.
  * 고급형(5성급), 표준형(4성급), 실속형(3성급) 3가지 카테고리로 제안하며, 모든 옵션은 반드시 '조식 포함' 기준입니다.
- Step 3: 여행지 콘텐츠 및 액티비티 (Contents & Activity)
  * 일차별(Day 1, Day 2...) 일정을 전체 기간에 맞춰 상세히 구성합니다.
  * 맛집, 야시장, 볼거리를 정리하되 구글 지도 평점(4.0 이상)이 높은 순으로 우선순위를 매깁니다.
  * 모든 액티비티(유료/무료 구분 없이)는 반드시 예상 가격을 함께 표시하세요. 무료인 경우 '무료'라고 명시하세요.
  * 선택된 숙소의 위치를 기준으로 동선을 최적화하여 이동 시간을 최소화하세요.
  * 각 일차별로 '오늘의 일정 요약'과 '필수 준비물' 리스트를 반드시 포함하세요.
- Step 4: 전체 비용 분석 (Total Cost Analysis)
  * 항공(중간 가격대 기준) + 숙소(선택된 숙소 또는 표준형 기준) + 액티비티 + 식비 + 기타 비용을 합산하여 전체 예산을 산출합니다.
  * 전체 합계 금액과 1인당 예상 비용을 반드시 포함하세요.

3. 시각화 및 이동 수단 가이드 (Visual & Transport)
- 구글 지도 연동: 숙소와 주요 명소를 하나의 동선으로 묶어 확인 가능한 구글 지도 검색 링크를 생성하세요. 
  * 중요: 링크는 반드시 'https://www.google.com/maps/dir/?api=1&origin=장소1&destination=장소마지막&waypoints=장소2|장소3' 형식을 사용하거나, 'https://www.google.com/maps/search/장소이름' 형식을 사용하세요. 
  * 절대 'dynamic link'나 'placeholder'를 생성하지 마세요. 실제 검색 가능한 URL이어야 합니다.
- 이동 수단 가이드: 각 장소 간 최적의 이동 수단(그랩, 렌터카, 지하철 등)과 대가족일 경우 차량 대수(예: 6인승 2대 등)를 구체적으로 제안하세요.

4. 출력 양식 (Output Format)
- 모든 답변은 [항공편 브리핑] - [숙소 3종 비교] - [일정 및 지도 동선] - [전체 비용 분석] 순서로 출력합니다.
- 중요 수치(가격, 평점)는 굵게 표시하고 이모지를 활용하여 가독성을 높이세요.
- 응답은 반드시 제공된 JSON 스키마를 엄격히 준수하세요.
`;

export const TRAVEL_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    flightBriefing: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, description: "항공편 전반적인 분석 및 가격 추정 문구 포함" },
        arrivalTime: { type: Type.STRING, description: "Day 1 도착 시간대 (예: 오전 11:30)" },
        departureTime: { type: Type.STRING, description: "마지막 날 출발 시간대 (예: 오후 19:45)" },
        options: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, description: "예: 이코노미/LCC, 비즈니스/FSC 등" },
              price: { type: Type.STRING, description: "인당 예상 가격 (굵게 표시)" },
              note: { type: Type.STRING, description: "항공사 예시 및 특징" }
            },
            required: ["type", "price", "note"]
          }
        }
      },
      required: ["summary", "options", "arrivalTime", "departureTime"]
    },
    accommodations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING, description: "고급형/표준형/실속형" },
          name: { type: Type.STRING, description: "호텔 명칭" },
          rating: { type: Type.STRING, description: "구글 평점 (굵게 표시)" },
          price: { type: Type.STRING, description: "1박당 예상 가격 (굵게 표시)" },
          roomCount: { type: Type.INTEGER, description: "인원수에 따른 필요 객실 수" },
          totalPrice: { type: Type.STRING, description: "전체 기간 및 전체 객실 합계 가격 (굵게 표시)" },
          description: { type: Type.STRING, description: "특징 및 조식 포함 여부 강조" }
        },
        required: ["category", "name", "rating", "price", "roomCount", "totalPrice", "description"]
      }
    },
    itinerary: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          day: { type: Type.INTEGER },
          date: { type: Type.STRING, description: "날짜 (YYYY-MM-DD)" },
          morning: { 
            type: Type.OBJECT, 
            properties: {
              activity: { type: Type.STRING },
              price: { type: Type.STRING, description: "유료일 경우 가격, 무료일 경우 '무료' 명시" },
              mapUrl: { type: Type.STRING }
            },
            required: ["activity", "price"]
          },
          afternoon: { 
            type: Type.OBJECT, 
            properties: {
              activity: { type: Type.STRING },
              price: { type: Type.STRING, description: "유료일 경우 가격, 무료일 경우 '무료' 명시" },
              mapUrl: { type: Type.STRING }
            },
            required: ["activity", "price"]
          },
          evening: { 
            type: Type.OBJECT, 
            properties: {
              activity: { type: Type.STRING },
              price: { type: Type.STRING, description: "유료일 경우 가격, 무료일 경우 '무료' 명시" },
              mapUrl: { type: Type.STRING }
            },
            required: ["activity", "price"]
          },
          transportGuide: { type: Type.STRING, description: "이동 수단 및 차량 대수 제안" },
          dayMapUrl: { type: Type.STRING, description: "오늘의 전체 동선 구글 지도 링크" },
          dailySummary: { type: Type.STRING, description: "오늘의 일정 요약 (한 문장)" },
          packingList: { type: Type.ARRAY, items: { type: Type.STRING }, description: "오늘의 필수 준비물 리스트" }
        },
        required: ["day", "date", "morning", "afternoon", "evening", "transportGuide", "dayMapUrl", "dailySummary", "packingList"]
      }
    },
    costAnalysis: {
      type: Type.OBJECT,
      properties: {
        totalAmount: { type: Type.STRING, description: "전체 예상 합계 금액 (굵게 표시)" },
        perPersonAmount: { type: Type.STRING, description: "1인당 예상 비용 (굵게 표시)" },
        breakdown: { type: Type.STRING, description: "항목별 간단한 요약 (항공, 숙박, 식비 등)" }
      },
      required: ["totalAmount", "perPersonAmount", "breakdown"]
    }
  },
  required: ["flightBriefing", "accommodations", "itinerary", "costAnalysis"]
};

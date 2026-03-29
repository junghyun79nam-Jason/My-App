/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Plane, 
  Hotel, 
  MapPin, 
  Users, 
  Calendar, 
  Wallet, 
  ChevronRight, 
  Loader2, 
  Sparkles, 
  Info,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  TrendingUp,
  Award,
  Coins
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { cn } from './lib/utils';
import { TRAVEL_SYSTEM_INSTRUCTION, TRAVEL_RESPONSE_SCHEMA } from './constants';

// --- Types ---
interface FlightOption {
  type: string;
  price: string;
  note: string;
}

interface FlightBriefing {
  summary: string;
  arrivalTime: string;
  departureTime: string;
  options: FlightOption[];
}

interface Accommodation {
  category: string;
  name: string;
  rating: string;
  price: string;
  roomCount: number;
  totalPrice: string;
  description: string;
}

interface Activity {
  activity: string;
  price?: string;
  mapUrl?: string;
}

interface DayPlan {
  day: number;
  date: string;
  morning: Activity;
  afternoon: Activity;
  evening: Activity;
  transportGuide: string;
  dayMapUrl: string;
  dailySummary: string;
  packingList: string[];
}

interface CostAnalysis {
  totalAmount: string;
  perPersonAmount: string;
  breakdown: string;
}

interface TravelResponse {
  flightBriefing: FlightBriefing;
  accommodations: Accommodation[];
  itinerary: DayPlan[];
  costAnalysis: CostAnalysis;
}

// --- Components ---

const Header = () => (
  <header className="bg-white border-b border-slate-100 sticky top-0 z-50">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center shadow-lg shadow-brand-200">
          <Plane className="text-white w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Global Travel Architect</h1>
          <p className="text-[10px] text-brand-600 font-bold uppercase tracking-widest">Premium AI Concierge</p>
        </div>
      </div>
    </div>
  </header>
);

export default function App() {
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [response, setResponse] = useState<TravelResponse | null>(null);
  const [selectedHotelIndex, setSelectedHotelIndex] = useState<number | null>(null);
  const [itineraryLoading, setItineraryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form States
  const [location, setLocation] = useState('');
  const [startDate, setStartDate] = useState('2026-03-29');
  const [endDate, setEndDate] = useState('2026-04-02');
  const [pax, setPax] = useState('성인 3명');
  const [rooms, setRooms] = useState(1);
  const [requirements, setRequirements] = useState('');

  const calculateDuration = () => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return { nights: 0, text: '' };
    
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return { nights: 0, text: '종료일 오류' };
    if (diffDays === 0) return { nights: 0, text: '당일 여행' };
    return { nights: diffDays, text: `${diffDays}박 ${diffDays + 1}일` };
  };

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    const start = new Date(val);
    const duration = calculateDuration();
    const end = new Date(start);
    end.setDate(start.getDate() + (duration.nights || 4));
    setEndDate(end.toISOString().split('T')[0]);
  };

  const handleNightsChange = (n: number) => {
    const start = new Date(startDate);
    const end = new Date(start);
    end.setDate(start.getDate() + n);
    setEndDate(end.toISOString().split('T')[0]);
  };

  const loadingMessages = [
    "항공편 최적가를 분석하고 있습니다...",
    "등급별 숙소 큐레이션을 진행 중입니다...",
    "구글 평점 4.0 이상의 핫플레이스를 선별하고 있습니다...",
    "이동 수단 및 차량 대수를 계산 중입니다...",
    "최종 트래블 리포트를 생성하고 있습니다."
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (loading) {
      interval = setInterval(() => {
        setLoadingStep((prev) => (prev < loadingMessages.length - 1 ? prev + 1 : prev));
      }, 4000);
    } else {
      setLoadingStep(0);
    }
    return () => clearInterval(interval);
  }, [loading]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location) {
      setError('여행 지역을 입력해주세요.');
      return;
    }

    setLoading(true);
    setError(null);
    setResponse(null);
    setSelectedHotelIndex(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const model = "gemini-3-flash-preview";
      
      const prompt = `
        지역: ${location}
        일정: ${startDate} ~ ${endDate} (${calculateDuration().text})
        인원수: ${pax}
        요청 객실 수: ${rooms}개
        특별 요구사항: ${requirements || '없음'}

        위 정보를 바탕으로 항공, 숙소, 일정을 포함한 종합 여행 계획을 설계해주세요.
      `;

      const result = await ai.models.generateContent({
        model,
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          systemInstruction: TRAVEL_SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: TRAVEL_RESPONSE_SCHEMA,
        },
      });

      if (!result.text) {
        throw new Error('AI 응답이 비어있습니다.');
      }

      let data: TravelResponse;
      try {
        const jsonMatch = result.text.match(/\{[\s\S]*\}/);
        const jsonStr = jsonMatch ? jsonMatch[0] : result.text;
        data = JSON.parse(jsonStr) as TravelResponse;
      } catch (parseErr) {
        console.error('JSON Parse Error:', parseErr, 'Raw Text:', result.text);
        throw new Error('데이터 형식이 올바르지 않습니다. 다시 시도해 주세요.');
      }
      
      setResponse(data);
    } catch (err: any) {
      console.error('Generation Error:', err);
      setError(err.message || '여행 계획을 생성하는 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleHotelSelect = async (index: number) => {
    if (!response || itineraryLoading) return;
    
    setSelectedHotelIndex(index);
    setItineraryLoading(true);
    const selectedHotel = response.accommodations[index];

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const model = "gemini-3-flash-preview";
      
      const prompt = `
        기존 여행 계획 정보:
        지역: ${location}
        일정: ${startDate} ~ ${endDate} (${calculateDuration().text})
        인원수: ${pax}
        요청 객실 수: ${rooms}개
        항공편 정보: ${response.flightBriefing.summary}
        
        선택된 숙소: ${selectedHotel.name} (${selectedHotel.category})
        숙소 가격: ${selectedHotel.totalPrice} (전체 기간 합계)
        특징: ${selectedHotel.description}

        위 숙소를 거점으로 하여 동선을 최적화한 새로운 일정과, 이 숙소를 반영한 새로운 전체 비용 분석을 설계해주세요. 
        모든 액티비티는 반드시 예상 가격을 포함해야 합니다.
        응답은 반드시 'itinerary'와 'costAnalysis' 필드를 포함하는 JSON 형식이어야 합니다.
      `;

      const result = await ai.models.generateContent({
        model,
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          systemInstruction: "당신은 여행 동선 및 비용 최적화 전문가입니다. 선택된 숙소의 위치를 고려하여 가장 효율적인 일차별 동선을 제안하고, 해당 숙소의 가격을 반영하여 전체 여행 비용(항공+숙박+식비+기타)을 다시 계산하세요. 응답은 반드시 JSON 형식이어야 하며 'itinerary'와 'costAnalysis' 키를 포함해야 합니다.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              itinerary: TRAVEL_RESPONSE_SCHEMA.properties.itinerary,
              costAnalysis: TRAVEL_RESPONSE_SCHEMA.properties.costAnalysis
            },
            required: ["itinerary", "costAnalysis"]
          },
        },
      });

      if (!result.text) throw new Error('AI 응답이 비어있습니다.');

      const data = JSON.parse(result.text);
      setResponse({
        ...response,
        itinerary: data.itinerary,
        costAnalysis: data.costAnalysis
      });
    } catch (err) {
      console.error('Itinerary Optimization Error:', err);
      setError('일정 최적화 중 오류가 발생했습니다.');
    } finally {
      setItineraryLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Input Form */}
          <div className="lg:col-span-4 space-y-6">
            <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
              <div className="flex items-center gap-2 mb-6">
                <Sparkles className="w-5 h-5 text-brand-600" />
                <h2 className="text-lg font-bold text-slate-900">여행 설계 요청</h2>
              </div>

              <form onSubmit={handleGenerate} className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">지역 (Location)</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="예: 다낭, 도쿄, 제주도"
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-brand-500 transition-all text-sm"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">출발일 (Start)</label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input 
                          type="date" 
                          className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-brand-500 transition-all text-sm"
                          value={startDate}
                          onChange={(e) => handleStartDateChange(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">종료일 (End)</label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input 
                          type="date" 
                          className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-brand-500 transition-all text-sm"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-2">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                        <span className="text-xs font-bold text-brand-600">{calculateDuration().text}</span>
                      </div>
                      <div className="flex items-center gap-1 bg-slate-100 rounded-lg px-2 py-1">
                        <button 
                          type="button"
                          onClick={() => handleNightsChange(Math.max(1, calculateDuration().nights - 1))}
                          className="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-brand-600 font-bold"
                        >
                          -
                        </button>
                        <span className="text-[10px] font-bold text-slate-600 w-4 text-center">{calculateDuration().nights}</span>
                        <button 
                          type="button"
                          onClick={() => handleNightsChange(calculateDuration().nights + 1)}
                          className="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-brand-600 font-bold"
                        >
                          +
                        </button>
                        <span className="text-[10px] text-slate-400 font-medium ml-1">박</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex flex-col">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">인원 (Pax)</label>
                        <div className="relative">
                          <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
                          <input 
                            type="text" 
                            placeholder="성인 3명"
                            className="w-24 pl-8 pr-3 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-brand-500 transition-all text-xs font-medium"
                            value={pax}
                            onChange={(e) => setPax(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="flex flex-col">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">객실 (Rooms)</label>
                        <div className="flex items-center gap-1 bg-slate-50 rounded-xl px-2 py-1.5 border border-slate-100">
                          <button 
                            type="button"
                            onClick={() => setRooms(Math.max(1, rooms - 1))}
                            className="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-brand-600 font-bold transition-colors"
                          >
                            -
                          </button>
                          <span className="text-xs font-bold text-slate-600 w-4 text-center">{rooms}</span>
                          <button 
                            type="button"
                            onClick={() => setRooms(rooms + 1)}
                            className="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-brand-600 font-bold transition-colors"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">특별 요구사항 (Optional)</label>
                  <textarea 
                    placeholder="예: 비즈니스석 선호, 휠체어 사용, 한식 필수 등"
                    className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-brand-500 transition-all text-sm min-h-[100px] resize-none"
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                  />
                </div>

                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white py-4 rounded-2xl font-bold shadow-lg shadow-brand-200 transition-all flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <div className="flex flex-col items-center">
                        <span className="text-sm font-medium">{loadingMessages[loadingStep]}</span>
                        <span className="text-[10px] text-brand-300 mt-1">AI 아키텍트가 설계 중입니다...</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      <span>여행 플랜 설계하기</span>
                    </>
                  )}
                </button>
              </form>
            </section>

            {error && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-100 rounded-2xl p-4 space-y-3"
              >
                <div className="flex gap-3 items-start">
                  <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
                  <p className="text-sm text-red-700 font-medium">{error}</p>
                </div>
              </motion.div>
            )}
          </div>

          {/* Right Column: Results */}
          <div className="lg:col-span-8">
            <AnimatePresence mode="wait">
              {!response && !loading && (
                <motion.div 
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="h-full flex flex-col items-center justify-center text-center p-12 bg-white rounded-[40px] border border-dashed border-slate-200"
                >
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                    <Plane className="w-10 h-10 text-slate-300" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-2">여행 설계를 시작하세요</h3>
                  <p className="text-slate-500 max-w-sm">
                    지역, 일정, 인원수를 입력하면 AI 아키텍트가 최적의 항공, 숙소, 일정을 제안합니다.
                  </p>
                </motion.div>
              )}

              {loading && (
                <motion.div 
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-6"
                >
                  <div className="bg-white rounded-[40px] p-8 border border-slate-100 animate-pulse">
                    <div className="h-8 w-48 bg-slate-100 rounded-lg mb-4" />
                    <div className="h-4 w-full bg-slate-50 rounded-lg mb-2" />
                    <div className="h-4 w-2/3 bg-slate-50 rounded-lg" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="bg-white rounded-3xl p-6 h-64 animate-pulse border border-slate-100" />
                    ))}
                  </div>
                </motion.div>
              )}

              {response && (
                <motion.div 
                  key="result"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-10"
                >
                  {/* Flight Briefing */}
                  <section className="bg-white rounded-[40px] p-8 shadow-sm border border-slate-100">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="bg-brand-100 p-2 rounded-xl">
                        <Plane className="w-5 h-5 text-brand-600" />
                      </div>
                      <h2 className="text-xl font-bold text-slate-900">[항공편 브리핑]</h2>
                    </div>
                    <div className="mb-6 text-slate-600 leading-relaxed">
                      <ReactMarkdown>{response.flightBriefing.summary}</ReactMarkdown>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex items-center gap-4">
                        <div className="bg-white p-2 rounded-xl shadow-sm">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Day 1 도착 시간대</span>
                          <span className="text-sm font-bold text-slate-900">{response.flightBriefing.arrivalTime}</span>
                        </div>
                      </div>
                      <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex items-center gap-4">
                        <div className="bg-white p-2 rounded-xl shadow-sm">
                          <AlertCircle className="w-4 h-4 text-brand-500" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">마지막 날 출발 시간대</span>
                          <span className="text-sm font-bold text-slate-900">{response.flightBriefing.departureTime}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {response.flightBriefing.options.map((opt, i) => (
                        <div key={i} className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
                          <span className="text-[10px] font-bold text-brand-600 uppercase tracking-widest block mb-1">{opt.type}</span>
                          <div className="text-lg font-black text-slate-900 mb-2">
                            <ReactMarkdown>{opt.price}</ReactMarkdown>
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed">{opt.note}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Accommodation Comparison */}
                  <section className="space-y-6">
                    <div className="flex items-center gap-3">
                      <div className="bg-brand-100 p-2 rounded-xl">
                        <Hotel className="w-5 h-5 text-brand-600" />
                      </div>
                      <h2 className="text-xl font-bold text-slate-900">[숙소 3종 비교]</h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {response.accommodations.map((acc, i) => (
                        <div key={i} className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-all">
                          <div className={cn(
                            "inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest mb-4",
                            acc.category === '고급형' ? "bg-purple-100 text-purple-700" :
                            acc.category === '표준형' ? "bg-brand-100 text-brand-700" :
                            "bg-emerald-100 text-emerald-700"
                          )}>
                            {acc.category}
                          </div>
                          <h3 className="font-bold text-slate-900 mb-2">{acc.name}</h3>
                          <div className="flex flex-col gap-2 mb-4">
                            <div className="flex items-center gap-4">
                              <div className="flex items-center gap-1">
                                <Sparkles className="w-3 h-3 text-amber-500" />
                                <span className="text-xs font-bold"><ReactMarkdown>{acc.rating}</ReactMarkdown></span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Wallet className="w-3 h-3 text-slate-400" />
                                <span className="text-xs font-bold"><ReactMarkdown>{acc.price}</ReactMarkdown></span>
                                <span className="text-[10px] text-slate-400 font-medium">/박</span>
                              </div>
                            </div>
                            
                            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">객실 수</span>
                                <span className="text-xs font-black text-slate-900">{acc.roomCount}개</span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">총 합계</span>
                                <span className="text-xs font-black text-brand-600"><ReactMarkdown>{acc.totalPrice}</ReactMarkdown></span>
                              </div>
                            </div>
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed mb-6">{acc.description}</p>
                          
                          <button
                            onClick={() => handleHotelSelect(i)}
                            disabled={itineraryLoading}
                            className={cn(
                              "w-full py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2",
                              selectedHotelIndex === i 
                                ? "bg-brand-600 text-white shadow-lg shadow-brand-100" 
                                : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                            )}
                          >
                            {selectedHotelIndex === i ? (
                              <>
                                <Sparkles className="w-3 h-3" />
                                <span>선택됨 (최적화 완료)</span>
                              </>
                            ) : (
                              <>
                                <MapPin className="w-3 h-3" />
                                <span>이 숙소로 일정 최적화</span>
                              </>
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Itinerary & Map */}
                  <section className="space-y-8">
                    <div className="flex items-center gap-3">
                      <div className="bg-brand-100 p-2 rounded-xl">
                        <Calendar className="w-5 h-5 text-brand-600" />
                      </div>
                      <h2 className="text-xl font-bold text-slate-900">[일정 및 지도 동선]</h2>
                      {itineraryLoading && (
                        <div className="flex items-center gap-2 ml-auto">
                          <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                          <span className="text-xs font-bold text-brand-600">동선 최적화 중...</span>
                        </div>
                      )}
                    </div>
                    
                    <div className={cn("space-y-12 transition-opacity duration-300", itineraryLoading && "opacity-50 pointer-events-none")}>
                      {response.itinerary.map((day, i) => (
                        <div key={i} className="relative pl-12">
                          <div className="absolute left-0 top-0 w-10 h-10 bg-brand-600 rounded-full flex items-center justify-center text-white font-black text-sm z-10 shadow-lg shadow-brand-100">
                            D{day.day}
                          </div>
                          <div className="absolute left-5 top-10 bottom-0 w-px bg-slate-100" />
                          
                          <div className="space-y-6">
                            <div className="flex items-center justify-between">
                              <h3 className="text-lg font-bold text-slate-900">{day.date}</h3>
                              {day.dayMapUrl && !day.dayMapUrl.includes('dynamic') && !day.dayMapUrl.includes('placeholder') && (
                                <a 
                                  href={day.dayMapUrl} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 px-4 py-2 bg-brand-50 text-brand-700 rounded-xl text-xs font-bold hover:bg-brand-100 transition-colors"
                                >
                                  <MapPin className="w-3.5 h-3.5" />
                                  전체 동선 지도
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <DayActivity time="오전" data={day.morning} />
                              <DayActivity time="오후" data={day.afternoon} />
                              <DayActivity time="저녁/숙소" data={day.evening} />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <TrendingUp className="w-4 h-4 text-brand-600" />
                                  <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">이동 수단 가이드</span>
                                </div>
                                <p className="text-sm text-slate-700 leading-relaxed">{day.transportGuide}</p>
                              </div>
                              
                              <div className="bg-brand-50 rounded-2xl p-5 border border-brand-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <Sparkles className="w-4 h-4 text-brand-600" />
                                  <span className="text-xs font-bold text-brand-600 uppercase tracking-widest">오늘의 일정 요약</span>
                                </div>
                                <p className="text-sm text-brand-800 leading-relaxed font-medium">{day.dailySummary}</p>
                              </div>
                            </div>

                            <div className="bg-amber-50 rounded-2xl p-5 border border-amber-100">
                              <div className="flex items-center gap-2 mb-3">
                                <Info className="w-4 h-4 text-amber-600" />
                                <span className="text-xs font-bold text-amber-700 uppercase tracking-widest">필수 준비물</span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {day.packingList.map((item, idx) => (
                                  <span key={idx} className="bg-white px-3 py-1 rounded-full text-[10px] font-bold text-amber-700 border border-amber-200 shadow-sm">
                                    {item}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Cost Analysis */}
                  <section className="bg-brand-900 rounded-[40px] p-8 text-white shadow-2xl shadow-brand-200 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-brand-800 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl opacity-50" />
                    <div className="relative z-10">
                      <div className="flex items-center gap-3 mb-8">
                        <div className="bg-brand-800 p-2 rounded-xl">
                          <Coins className="w-5 h-5 text-brand-300" />
                        </div>
                        <h2 className="text-xl font-bold">[전체 비용 분석]</h2>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                        <div className="space-y-1">
                          <span className="text-xs font-bold text-brand-300 uppercase tracking-widest">전체 예상 합계</span>
                          <div className="text-4xl font-black tracking-tight">
                            <ReactMarkdown>{response.costAnalysis.totalAmount}</ReactMarkdown>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs font-bold text-brand-300 uppercase tracking-widest">1인당 예상 비용</span>
                          <div className="text-4xl font-black tracking-tight text-brand-300">
                            <ReactMarkdown>{response.costAnalysis.perPersonAmount}</ReactMarkdown>
                          </div>
                        </div>
                      </div>

                      <div className="bg-brand-800/50 rounded-3xl p-6 border border-brand-700/50">
                        <h4 className="text-xs font-bold text-brand-300 uppercase tracking-widest mb-4">비용 상세 요약</h4>
                        <div className="text-sm text-brand-100 leading-relaxed">
                          <ReactMarkdown>{response.costAnalysis.breakdown}</ReactMarkdown>
                        </div>
                      </div>
                    </div>
                  </section>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-100 py-12 mt-20">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-slate-400 text-sm">© 2026 Global Travel Architect. Powered by Gemini AI.</p>
        </div>
      </footer>
    </div>
  );
}

const DayActivity = ({ time, data }: { time: string, data: Activity }) => (
  <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
    <div className="flex items-center justify-between mb-3">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{time}</span>
      {data.price && <span className="text-[10px] font-bold text-brand-600">{data.price}</span>}
    </div>
    <div className="text-sm text-slate-700 font-medium mb-3 leading-relaxed">
      {data.activity}
    </div>
    {data.mapUrl && !data.mapUrl.includes('dynamic') && !data.mapUrl.includes('placeholder') && (
      <a 
        href={data.mapUrl} 
        target="_blank" 
        rel="noopener noreferrer"
        className="text-[10px] font-bold text-slate-400 hover:text-brand-600 flex items-center gap-1 transition-colors"
      >
        <MapPin className="w-3 h-3" />
        위치 보기
      </a>
    )}
  </div>
);

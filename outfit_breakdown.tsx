import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  X, 
  Image as ImageIcon, 
  Camera, 
  LayoutGrid, 
  ChevronRight,
  Download,
  Maximize2,
  RefreshCw,
  Clock,
  Settings as SettingsIcon,
  User,
  Moon,
  Sun,
  Columns,
  UserCheck,
  MessageSquare,
  Copy,
  Check
} from 'lucide-react';

const RATIOS = [
  { id: '3:4', label: 'Portrait', aspect: '3:4' },
  { id: '4:5', label: 'Instagram', aspect: '4:5' },
  { id: '9:16', label: 'Story', aspect: '9:16' }
];

const SETTING_LEVELS = ['Low', 'Medium', 'High'];

const DEFAULT_SETTINGS = {
  preservation: 'High',
  accuracy: 'High',
  poseVariation: 'High',
  backgroundMatch: 'High',
  realism: 'High'
};

const LOADING_MESSAGES = [
  "Analyzing your outfit...",
  "Building outfit breakdown...",
  "Finding the perfect environment...",
  "Creating your photoshoot...",
  "Styling detail shots...",
  "Capturing candid moments...",
  "Writing editorial captions...",
  "Finalizing images..."
];

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState('create');
  const [isDarkMode, setIsDarkMode] = useState(false);
  
  // Creation State
  const [uploadedImage, setUploadedImage] = useState(null);
  const [aspectRatio, setAspectRatio] = useState('3:4');
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  
  // Custom Environment Prompts (New)
  const [environmentPrompt, setEnvironmentPrompt] = useState('');
  const [vibePrompt, setVibePrompt] = useState('');
  
  // Generation State
  const [status, setStatus] = useState('idle'); // 'idle', 'generating', 'done'
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [results, setResults] = useState({ breakdown: null, environment: null, photoshoot: null, singlePhotos: [], candidFull: null, captions: null });
  const [resultTab, setResultTab] = useState('outfit');
  
  // Regeneration State
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [regenPrompt, setRegenPrompt] = useState("");
  const [isRegenerating, setIsRegenerating] = useState(false);

  // UI State
  const [fullscreenImage, setFullscreenImage] = useState(null);
  const [copiedCaption, setCopiedCaption] = useState(null);
  const fileInputRef = useRef(null);

  const handleDownload = (dataUrl, filename = 'outfit-breakdown.jpg') => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setUploadedImage(reader.result);
        setStatus('idle');
        setResults({ breakdown: null, environment: null, photoshoot: null, singlePhotos: [], candidFull: null, captions: null });
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setUploadedImage(null);
    setStatus('idle');
    setResults({ breakdown: null, environment: null, photoshoot: null, singlePhotos: [], candidFull: null, captions: null });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCopyCaption = (text, style) => {
    navigator.clipboard.writeText(text);
    setCopiedCaption(style);
    setTimeout(() => setCopiedCaption(null), 2000);
  };

  useEffect(() => {
    let interval;
    if (status === 'generating') {
      interval = setInterval(() => {
        setLoadingMsgIdx((prev) => (prev < LOADING_MESSAGES.length - 1 ? prev + 1 : prev));
      }, 2500);
    } else {
      setLoadingMsgIdx(0);
    }
    return () => clearInterval(interval);
  }, [status]);

  const handleGenerate = async () => {
    if (!uploadedImage) return;
    setStatus('generating');
    
    // Extract base64 data without prefix for the API
    const base64Data = uploadedImage.split(',')[1];
    
    try {
      const generateImage = async (promptText) => {
        const payload = {
          contents: [{
            role: "user",
            parts: [
              { text: promptText },
              {
                inlineData: {
                  mimeType: "image/jpeg", 
                  data: base64Data
                }
              }
            ]
          }],
          generationConfig: {
            responseModalities: ['IMAGE'],
            imageConfig: { aspectRatio: aspectRatio }
          }
        };

        const apiKey = ""; // Canvas provides this automatically
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent?key=${apiKey}`;
        
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        
        const result = await response.json();
        const part = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (part) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
        return null;
      };

      const generateCaptions = async () => {
        const payload = {
          contents: [{
            role: "user",
            parts: [
              { text: "Analisis pakaian/outfit dalam gambar ini. Buatlah 5 caption media sosial untuk foto ini dalam Bahasa Indonesia. Gaya yang dibutuhkan adalah: Professional (Profesional), Friendly (Ramah/Santai), Casual (Kasual), Selling (Menjual/Promosi), dan Simple (Sederhana). Kembalikan dalam format JSON murni tanpa markdown dengan key: professional, friendly, casual, selling, simple." },
              {
                inlineData: { mimeType: "image/jpeg", data: base64Data }
              }
            ]
          }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                professional: { type: "STRING" },
                friendly: { type: "STRING" },
                casual: { type: "STRING" },
                selling: { type: "STRING" },
                simple: { type: "STRING" }
              }
            }
          }
        };

        const apiKey = "";
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
        
        try {
          const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const result = await response.json();
          const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return JSON.parse(text);
          }
        } catch (e) {
          console.error("Caption generation failed", e);
        }
        return null;
      };

      // 1. Unified Environment Logic
      const userEnv = environmentPrompt.trim() !== '' || vibePrompt.trim() !== '' 
        ? `The environment MUST be: ${environmentPrompt}. The atmosphere, vibe, and lighting MUST be: ${vibePrompt}.` 
        : `a highly realistic, naturally matching cinematic environment based on their outfit style.`;

      // 2. Strict Global Rule for Realism (No glossy skin/hair)
      const globalRealism = `CRITICAL STRICT RULES: The person's face and skin MUST NOT be overly shiny, sweaty, oily, or glossy. Skin must have a natural matte finish with visible natural pores. Hair MUST look completely natural and matte, DO NOT make hair look overly shiny, glossy, or artificial. Ensure exact consistency of the person's face identity and outfit. Professional editorial fashion photography.`;

      const baseSinglePrompt = `Generate a single fashion photograph of the EXACT SAME person wearing the EXACT SAME outfit as the reference image, placed in this specific setting: [ ${userEnv} ]. ${globalRealism}`;

      // Run generation requests in parallel for better UX, with updated prompts
      const [breakdownImg, envImg, photoImg, candidImg, captionsData, single1, single2, single3] = await Promise.all([
        generateImage(`Create a clean fashion editorial flat-lay outfit breakdown of EXACTLY the clothing worn by the person in this reference image. ONLY show the clothes and accessories separated clearly on a clean neutral background. EXCLUDE the person entirely. EXCLUDE smartphones, earbuds, earrings, and necklaces. DO NOT add text or UI elements. High-end catalog photography style. Preserve original colors, materials, and textures perfectly.`),
        generateImage(`Place the EXACT person wearing the EXACT SAME outfit from the reference image into this specific setting: [ ${userEnv} ]. The person must look exactly the same. Do not change clothing, colors, or facial identity. ${globalRealism}`),
        generateImage(`Generate a perfectly symmetrical 3x3 contact sheet grid containing exactly 9 different fashion photographs of the EXACT SAME person wearing the EXACT SAME outfit as the reference image, placed in this specific setting: [ ${userEnv} ]. The 9 photos must show different natural poses. IMPORTANT: The image must be divided into exactly 3 equal columns and 3 equal rows. Ensure very thin, clean white grid lines between photos. DO NOT include any text, typography, or watermarks. Must be formatted as a single image containing a clean 3x3 grid layout. ${globalRealism}`),
        generateImage(`Generate a single full-body fashion photograph of the EXACT SAME person wearing the EXACT SAME outfit as the reference image, placed in this specific setting: [ ${userEnv} ]. The person must be in a highly realistic, full candid pose (e.g., walking dynamically, moving naturally, or looking away). Head-to-toe full body shot. ${globalRealism}`),
        generateCaptions(),
        generateImage(`${baseSinglePrompt} Pose: Medium shot, natural standing pose looking directly at the camera.`),
        generateImage(`${baseSinglePrompt} Pose: 3/4 shot, natural relaxed pose, looking away slightly.`),
        generateImage(`${baseSinglePrompt} Pose: Close-up portrait focusing on upper body and outfit details.`)
      ]);

      setResults({
        breakdown: breakdownImg,
        environment: envImg,
        photoshoot: photoImg,
        singlePhotos: [single1, single2, single3].filter(Boolean),
        candidFull: candidImg,
        captions: captionsData
      });
      
    } catch (error) {
      console.error("Generation failed:", error);
    } finally {
      setStatus('done');
      setResultTab('outfit'); 
    }
  };

  const handleTargetedRegenerate = async () => {
    if (!uploadedImage) return;
    setIsRegenerating(true);
    setShowRegenModal(false);
    
    const base64Data = uploadedImage.split(',')[1];
    
    try {
      const generateImage = async (promptText) => {
        const payload = {
          contents: [{
            role: "user",
            parts: [
              { text: promptText },
              {
                inlineData: { mimeType: "image/jpeg", data: base64Data }
              }
            ]
          }],
          generationConfig: {
            responseModalities: ['IMAGE'],
            imageConfig: { aspectRatio: aspectRatio }
          }
        };

        const apiKey = ""; // Canvas API Key
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent?key=${apiKey}`;
        
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        
        const result = await response.json();
        const part = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (part) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        return null;
      };

      const userEnv = environmentPrompt.trim() !== '' || vibePrompt.trim() !== '' 
        ? `The environment MUST be: ${environmentPrompt}. The atmosphere, vibe, and lighting MUST be: ${vibePrompt}.` 
        : `a highly realistic, naturally matching cinematic environment based on their outfit style.`;

      const globalRealism = `CRITICAL STRICT RULES: Face and skin MUST NOT be overly shiny, sweaty, oily, or glossy. Skin must have a natural matte finish. Hair MUST look completely natural and matte. Ensure exact consistency of the person's face identity and outfit.`;

      let basePrompt = "";
      if (resultTab === 'outfit') basePrompt = `Create a clean fashion editorial flat-lay outfit breakdown of EXACTLY the clothing worn by the person in this reference image. ONLY show the clothes and accessories separated clearly on a clean neutral background. EXCLUDE the person entirely. EXCLUDE smartphones, earbuds, earrings, and necklaces. DO NOT add text or UI elements. High-end catalog photography style.`;
      else if (resultTab === 'environment') basePrompt = `Place the EXACT person wearing the EXACT SAME outfit from the reference image into this specific setting: [ ${userEnv} ]. The person must look exactly the same. Do not change clothing, colors, or facial identity. Professional fashion photography. ${globalRealism}`;
      else if (resultTab === 'photoshoot') basePrompt = `Generate a perfectly symmetrical 3x3 contact sheet grid containing exactly 9 different fashion photographs of the EXACT SAME person wearing the EXACT SAME outfit as the reference image, placed in this specific setting: [ ${userEnv} ]. The 9 photos must show different natural poses. IMPORTANT: The image must be divided into exactly 3 equal columns and 3 equal rows. Ensure very thin, clean white grid lines between photos. DO NOT include any text, typography, or watermarks. Must be formatted as a single image containing a 3x3 grid layout. Professional photoshoot quality. ${globalRealism}`;
      else if (resultTab === 'singles') basePrompt = `Generate a single fashion photograph of the EXACT SAME person wearing the EXACT SAME outfit as the reference image, placed in this specific setting: [ ${userEnv} ]. ${globalRealism} Professional editorial fashion photography.`;
      else if (resultTab === 'candid') basePrompt = `Generate a single full-body fashion photograph of the EXACT SAME person wearing the EXACT SAME outfit as the reference image, placed in this specific setting: [ ${userEnv} ]. The person must be in a highly realistic, full candid pose (e.g., walking dynamically, moving naturally, or looking away). Head-to-toe full body shot. Professional editorial fashion photography. ${globalRealism}`;

      // Append custom user prompt
      const finalPrompt = regenPrompt.trim() !== "" 
        ? `${basePrompt}\n\nUSER SPECIFIC INSTRUCTIONS FOR THIS IMAGE (FOLLOW STRICTLY): ${regenPrompt}` 
        : basePrompt;
      
      if (resultTab === 'singles') {
        // Regenerate 3 distinct new single shots if they are on the singles tab
        const [newSingle1, newSingle2, newSingle3] = await Promise.all([
          generateImage(`${finalPrompt} Pose: Medium shot, natural standing pose.`),
          generateImage(`${finalPrompt} Pose: 3/4 shot, relaxed.`),
          generateImage(`${finalPrompt} Pose: Close-up portrait.`)
        ]);
        
        setResults(prev => ({
          ...prev,
          singlePhotos: [newSingle1, newSingle2, newSingle3].filter(Boolean)
        }));
      } else {
        const newImg = await generateImage(finalPrompt);
        if (newImg) {
          setResults(prev => ({
            ...prev,
            [resultTab === 'candid' ? 'candidFull' : resultTab]: newImg
          }));
        }
      }
    } catch (error) {
      console.error("Targeted generation failed:", error);
    } finally {
      setIsRegenerating(false);
      setRegenPrompt("");
    }
  };

  const SettingControl = ({ label, value, onChange }) => (
    <div className="mb-6">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs uppercase tracking-wider text-[#6F6F6F] dark:text-[#a1a1aa] font-medium">{label}</span>
      </div>
      <div className="flex gap-2">
        {SETTING_LEVELS.map(level => (
          <button
            key={level}
            onClick={() => onChange(level)}
            className={`flex-1 py-2 text-sm transition-all duration-200 border rounded-md ${
              value === level 
                ? 'bg-[#111111] dark:bg-[#f3f3f3] text-white dark:text-[#111111] border-[#111111] dark:border-[#f3f3f3]' 
                : 'bg-white dark:bg-[#1a1a1a] text-[#6F6F6F] dark:text-[#a1a1aa] border-[#E5E5E5] dark:border-[#333333] hover:border-[#111111] dark:hover:border-[#f3f3f3] hover:text-[#111111] dark:hover:text-[#f3f3f3]'
            }`}
          >
            {level}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className={isDarkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#0a0a0a] font-sans text-[#111111] dark:text-[#f3f3f3] flex flex-col transition-colors duration-300">
        
        {/* Navigation */}
        <nav className="sticky top-0 z-10 bg-[#F7F7F5]/80 dark:bg-[#0a0a0a]/80 backdrop-blur-md border-b border-[#E5E5E5] dark:border-[#333333] px-6 py-4 flex justify-between items-center transition-colors duration-300">
          <div className="text-xl font-semibold tracking-tight uppercase">
            Outfit Breakdown
          </div>
          <div className="flex items-center gap-8 text-sm font-medium text-[#6F6F6F] dark:text-[#a1a1aa]">
            <button 
              onClick={() => setActiveTab('create')}
              className={`transition-colors ${activeTab === 'create' ? 'text-[#111111] dark:text-[#f3f3f3]' : 'hover:text-[#111111] dark:hover:text-[#f3f3f3]'}`}
            >
              Create
            </button>
            <button 
              onClick={() => setActiveTab('history')}
              className={`transition-colors flex items-center gap-2 ${activeTab === 'history' ? 'text-[#111111] dark:text-[#f3f3f3]' : 'hover:text-[#111111] dark:hover:text-[#f3f3f3]'}`}
            >
              <Clock size={16} /> History
            </button>
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="hover:text-[#111111] dark:hover:text-[#f3f3f3] transition-colors">
              {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button className="hover:text-[#111111] dark:hover:text-[#f3f3f3] transition-colors"><SettingsIcon size={16} /></button>
            <button className="hover:text-[#111111] dark:hover:text-[#f3f3f3] transition-colors"><User size={16} /></button>
          </div>
        </nav>

        {/* Main Content Area */}
        <main className="flex-1 p-6 md:p-12 max-w-screen-2xl mx-auto w-full">
          {activeTab === 'create' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
              
              {}
              <div className="lg:col-span-5 flex flex-col gap-10">
                
                {/* Header */}
                <div>
                  <h1 className="text-4xl font-medium tracking-tight mb-3">Break down the look.</h1>
                  <p className="text-[#6F6F6F] dark:text-[#a1a1aa] leading-relaxed">
                    Upload an outfit reference and generate a complete visual breakdown, environment study, and fashion photoshoot.
                  </p>
                </div>

                {/* Upload Section */}
                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-xs font-semibold bg-[#111111] dark:bg-[#f3f3f3] text-white dark:text-[#111111] px-2 py-1 rounded">01</span>
                    <h2 className="text-sm uppercase tracking-widest font-medium">Upload</h2>
                  </div>
                  
                  {!uploadedImage ? (
                    <div 
                      className="border-2 border-dashed border-[#E5E5E5] dark:border-[#333333] rounded-xl p-12 flex flex-col items-center justify-center bg-white dark:bg-[#1a1a1a] hover:border-[#111111] dark:hover:border-[#f3f3f3] transition-colors cursor-pointer group"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <div className="w-12 h-12 bg-[#F7F7F5] dark:bg-[#2a2a2a] rounded-full flex items-center justify-center mb-4 group-hover:bg-[#111111] dark:group-hover:bg-[#f3f3f3] group-hover:text-white dark:group-hover:text-[#111111] transition-colors">
                        <Upload size={20} />
                      </div>
                      <p className="font-medium mb-1">Drop your outfit photo here</p>
                      <p className="text-sm text-[#6F6F6F] dark:text-[#a1a1aa]">or click to browse (JPG, PNG, WEBP)</p>
                      <input 
                        type="file" 
                        ref={fileInputRef}
                        onChange={handleImageUpload}
                        accept="image/*"
                        className="hidden" 
                      />
                    </div>
                  ) : (
                    <div className="relative rounded-xl overflow-hidden border border-[#E5E5E5] dark:border-[#333333] bg-white dark:bg-[#1a1a1a] group">
                      <img 
                        src={uploadedImage} 
                        alt="Uploaded reference" 
                        className="w-full h-auto max-h-[400px] object-contain bg-[#F7F7F5] dark:bg-[#0a0a0a]"
                      />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                        <button 
                          onClick={() => fileInputRef.current?.click()}
                          className="bg-white text-[#111111] px-4 py-2 rounded-md text-sm font-medium hover:bg-gray-200"
                        >
                          Replace
                        </button>
                        <button 
                          onClick={removeImage}
                          className="bg-[#111111] text-white border border-white/20 px-4 py-2 rounded-md text-sm font-medium hover:bg-black/80"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {/* Configure Section */}
                <section className={!uploadedImage ? 'opacity-40 pointer-events-none transition-opacity' : 'transition-opacity'}>
                  <div className="flex items-center gap-3 mb-6">
                    <span className="text-xs font-semibold bg-[#111111] dark:bg-[#f3f3f3] text-white dark:text-[#111111] px-2 py-1 rounded">02</span>
                    <h2 className="text-sm uppercase tracking-widest font-medium">Configure</h2>
                  </div>

                  {/* Aspect Ratio */}
                  <div className="mb-8 p-6 bg-white dark:bg-[#1a1a1a] rounded-xl border border-[#E5E5E5] dark:border-[#333333]">
                    <h3 className="text-xs uppercase tracking-wider text-[#6F6F6F] dark:text-[#a1a1aa] font-medium mb-4">Output Ratio</h3>
                    <div className="grid grid-cols-3 gap-4">
                      {RATIOS.map(ratio => (
                        <button
                          key={ratio.id}
                          onClick={() => setAspectRatio(ratio.id)}
                          className={`flex flex-col items-center p-4 rounded-lg border-2 transition-all ${
                            aspectRatio === ratio.id 
                              ? 'border-[#111111] dark:border-[#f3f3f3] bg-[#F7F7F5] dark:bg-[#2a2a2a]' 
                              : 'border-[#E5E5E5] dark:border-[#333333] hover:border-[#6F6F6F] dark:hover:border-[#888] bg-white dark:bg-[#1a1a1a]'
                          }`}
                        >
                          <div className={`border-2 border-current rounded-sm mb-3 ${
                            ratio.id === '3:4' ? 'w-6 h-8' : ratio.id === '4:5' ? 'w-6 h-7' : 'w-5 h-9'
                          }`} />
                          <span className="text-sm font-medium">{ratio.id}</span>
                          <span className="text-xs text-[#6F6F6F] dark:text-[#a1a1aa]">{ratio.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Settings */}
                  <div className="p-6 bg-white dark:bg-[#1a1a1a] rounded-xl border border-[#E5E5E5] dark:border-[#333333]">
                    <h3 className="text-sm font-medium mb-6">Generation Settings</h3>
                    
                    {/* New Environment Prompt Inputs */}
                    <div className="mb-6 space-y-4">
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <label className="text-xs uppercase tracking-wider text-[#6F6F6F] dark:text-[#a1a1aa] font-medium">Location / Environment (Optional)</label>
                        </div>
                        <input 
                          type="text"
                          value={environmentPrompt}
                          onChange={(e) => setEnvironmentPrompt(e.target.value)}
                          placeholder="e.g. Minimalist concrete studio, Snowy street in Tokyo"
                          className="w-full bg-[#F7F7F5] dark:bg-[#0a0a0a] border border-[#E5E5E5] dark:border-[#333333] rounded-md px-4 py-2.5 text-sm text-[#111111] dark:text-[#f3f3f3] focus:outline-none focus:border-[#111111] dark:focus:border-[#f3f3f3] transition-colors"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <label className="text-xs uppercase tracking-wider text-[#6F6F6F] dark:text-[#a1a1aa] font-medium">Atmosphere / Vibe (Optional)</label>
                        </div>
                        <input 
                          type="text"
                          value={vibePrompt}
                          onChange={(e) => setVibePrompt(e.target.value)}
                          placeholder="e.g. Moody cinematic lighting, Bright and sunny"
                          className="w-full bg-[#F7F7F5] dark:bg-[#0a0a0a] border border-[#E5E5E5] dark:border-[#333333] rounded-md px-4 py-2.5 text-sm text-[#111111] dark:text-[#f3f3f3] focus:outline-none focus:border-[#111111] dark:focus:border-[#f3f3f3] transition-colors"
                        />
                      </div>
                    </div>
                    
                    <div className="border-t border-[#E5E5E5] dark:border-[#333333] my-6"></div>

                    <SettingControl 
                      label="Reference Preservation" 
                      value={settings.preservation} 
                      onChange={(v) => setSettings({...settings, preservation: v})} 
                    />
                    <SettingControl 
                      label="Outfit Accuracy" 
                      value={settings.accuracy} 
                      onChange={(v) => setSettings({...settings, accuracy: v})} 
                    />
                    <SettingControl 
                      label="Pose Variation" 
                      value={settings.poseVariation} 
                      onChange={(v) => setSettings({...settings, poseVariation: v})} 
                    />
                  </div>
                </section>

                {/* Generate Action */}
                <section className={!uploadedImage ? 'opacity-40 pointer-events-none' : ''}>
                  <div className="flex items-center gap-3 mb-6">
                    <span className="text-xs font-semibold bg-[#111111] dark:bg-[#f3f3f3] text-white dark:text-[#111111] px-2 py-1 rounded">03</span>
                    <h2 className="text-sm uppercase tracking-widest font-medium">Generate</h2>
                  </div>
                  
                  <button
                    onClick={handleGenerate}
                    disabled={status === 'generating'}
                    className="w-full bg-[#111111] dark:bg-[#f3f3f3] text-white dark:text-[#111111] py-4 rounded-lg font-medium text-lg flex items-center justify-center gap-2 hover:bg-black/90 dark:hover:bg-white transition-all disabled:opacity-70"
                  >
                    {status === 'generating' ? (
                      <RefreshCw className="animate-spin" size={20} />
                    ) : (
                      <>Start Creating <ChevronRight size={20} /></>
                    )}
                  </button>
                </section>
              </div>

              {}
              <div className="lg:col-span-7">
                <div className="sticky top-24 h-[calc(100vh-8rem)]">
                  
                  {/* IDLE STATE */}
                  {status === 'idle' && (
                    <div className="w-full h-full border border-[#E5E5E5] dark:border-[#333333] bg-white dark:bg-[#1a1a1a] rounded-2xl flex flex-col items-center justify-center text-[#6F6F6F] dark:text-[#a1a1aa] p-12 text-center transition-colors duration-300">
                      <ImageIcon size={48} className="mb-6 opacity-20" />
                      <h3 className="text-xl text-[#111111] dark:text-[#f3f3f3] font-medium mb-2">Ready to generate</h3>
                      <p className="max-w-md">Upload an image and configure your settings to generate a complete visual outfit breakdown.</p>
                    </div>
                  )}

                  {/* LOADING STATE */}
                  {status === 'generating' && (
                    <div className="w-full h-full border border-[#E5E5E5] dark:border-[#333333] bg-white dark:bg-[#1a1a1a] rounded-2xl flex flex-col items-center justify-center p-12 transition-colors duration-300">
                      <div className="relative w-24 h-24 mb-10">
                        <div className="absolute inset-0 border-2 border-[#E5E5E5] dark:border-[#333333] rounded-full"></div>
                        <div className="absolute inset-0 border-2 border-[#111111] dark:border-[#f3f3f3] rounded-full border-t-transparent animate-spin"></div>
                      </div>
                      <div className="h-8 overflow-hidden">
                        <p 
                          className="text-lg font-medium transition-transform duration-500 ease-in-out text-[#111111] dark:text-[#f3f3f3]"
                          style={{ transform: `translateY(-${loadingMsgIdx * 2}rem)` }}
                        >
                          {LOADING_MESSAGES.map((msg, i) => (
                            <span key={i} className="block h-8 leading-8">{msg}</span>
                          ))}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* RESULTS STATE */}
                  {status === 'done' && (
                    <div className="w-full h-full flex flex-col bg-white dark:bg-[#1a1a1a] border border-[#E5E5E5] dark:border-[#333333] rounded-2xl overflow-hidden transition-colors duration-300 relative">
                      
                      {/* Result Tabs */}
                      <div className="flex border-b border-[#E5E5E5] dark:border-[#333333] bg-[#F7F7F5] dark:bg-[#0a0a0a] overflow-x-auto custom-scrollbar">
                        {[
                          { id: 'outfit', icon: LayoutGrid, label: '01 Outfit' },
                          { id: 'environment', icon: ImageIcon, label: '02 Env' },
                          { id: 'photoshoot', icon: Camera, label: '03 3x3' },
                          { id: 'singles', icon: Columns, label: '04 Singles' },
                          { id: 'candid', icon: UserCheck, label: '05 Candid' },
                          { id: 'captions', icon: MessageSquare, label: '06 Captions' }
                        ].map(tab => (
                          <button
                            key={tab.id}
                            onClick={() => setResultTab(tab.id)}
                            className={`flex-1 min-w-[90px] py-4 px-2 sm:px-4 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium transition-colors border-r border-[#E5E5E5] dark:border-[#333333] last:border-r-0 ${
                              resultTab === tab.id 
                                ? 'bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-[#f3f3f3]' 
                                : 'text-[#6F6F6F] dark:text-[#a1a1aa] hover:bg-white/50 dark:hover:bg-[#1a1a1a]/50'
                            }`}
                          >
                            <tab.icon size={16} className="hidden sm:block" />
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      {/* Result Content */}
                      <div className="flex-1 p-6 relative overflow-hidden flex flex-col">
                        <div className="flex-1 relative bg-[#F7F7F5] dark:bg-[#0a0a0a] rounded-xl overflow-hidden border border-[#E5E5E5] dark:border-[#333333] group flex items-center justify-center">
                          
                          {/* Image Display */}
                          {resultTab === 'outfit' && results.breakdown && <img src={results.breakdown} alt="Outfit Breakdown" className="w-full h-full object-contain p-4" />}
                          {resultTab === 'environment' && results.environment && <img src={results.environment} alt="Environment" className="w-full h-full object-contain p-4" />}
                          {resultTab === 'photoshoot' && results.photoshoot && <img src={results.photoshoot} alt="3x3 Photoshoot" className="w-full h-full object-contain p-4" />}
                          {resultTab === 'candid' && results.candidFull && <img src={results.candidFull} alt="Candid Full Body" className="w-full h-full object-contain p-4" />}

                          {/* Grid for Singles */}
                          {resultTab === 'singles' && results.singlePhotos && results.singlePhotos.length > 0 && (
                            <div className="absolute inset-0 p-4 overflow-y-auto custom-scrollbar">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 h-max">
                                {results.singlePhotos.map((photo, idx) => {
                                  const aspectClass = aspectRatio === '3:4' ? 'aspect-[3/4]' : aspectRatio === '4:5' ? 'aspect-[4/5]' : 'aspect-[9/16]';
                                  
                                  return (
                                  <div key={idx} className={`relative group rounded-lg overflow-hidden border border-[#E5E5E5] dark:border-[#333333] ${aspectClass} bg-[#111111] dark:bg-[#1a1a1a] shadow-sm`}>
                                    <img src={photo} alt={`Single shot ${idx + 1}`} className="absolute inset-0 w-full h-full object-cover" />
                                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                                        <button 
                                          onClick={(e) => { e.stopPropagation(); setFullscreenImage(photo); }} 
                                          className="bg-white text-black p-2 rounded-md hover:bg-gray-200"
                                          title="View Fullscreen"
                                        >
                                          <Maximize2 size={16}/>
                                        </button>
                                        <button 
                                          onClick={(e) => { e.stopPropagation(); handleDownload(photo, `photoshoot-single-${idx + 1}.jpg`); }} 
                                          className="bg-white text-black p-2 rounded-md hover:bg-gray-200"
                                          title="Download"
                                        >
                                          <Download size={16}/>
                                        </button>
                                    </div>
                                  </div>
                                )})}
                              </div>
                            </div>
                          )}

                          {/* Captions Tab Render */}
                          {resultTab === 'captions' && results.captions && (
                            <div className="absolute inset-0 p-6 md:p-8 overflow-y-auto custom-scrollbar bg-white dark:bg-[#1a1a1a]">
                              <div className="max-w-2xl mx-auto space-y-4">
                                {Object.entries(results.captions).map(([style, text]) => (
                                  <div key={style} className="p-5 border border-[#E5E5E5] dark:border-[#333333] rounded-xl group hover:border-[#111111] dark:hover:border-[#f3f3f3] transition-colors relative bg-[#F7F7F5] dark:bg-[#0a0a0a]">
                                    <div className="flex justify-between items-start mb-3">
                                      <span className="text-xs font-semibold uppercase tracking-widest text-[#111111] dark:text-[#f3f3f3] bg-white dark:bg-[#1a1a1a] border border-[#E5E5E5] dark:border-[#333333] px-3 py-1.5 rounded-full">
                                        {style === 'selling' ? 'Menjual' : style}
                                      </span>
                                      <button 
                                        onClick={() => handleCopyCaption(text, style)}
                                        className="text-[#6F6F6F] hover:text-[#111111] dark:hover:text-[#f3f3f3] transition-colors p-2 -mr-2 -mt-2 rounded-full hover:bg-white dark:hover:bg-[#1a1a1a]"
                                        title="Copy caption"
                                      >
                                        {copiedCaption === style ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
                                      </button>
                                    </div>
                                    <p className="text-sm md:text-base text-[#111111] dark:text-[#f3f3f3] leading-relaxed whitespace-pre-wrap">
                                      {text}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Targeted Local Loading Overlay */}
                          {isRegenerating && (
                            <div className="absolute inset-0 bg-white/80 dark:bg-[#0a0a0a]/80 backdrop-blur flex flex-col items-center justify-center z-10 transition-colors">
                              <RefreshCw className="animate-spin text-[#111111] dark:text-[#f3f3f3] mb-4" size={32} />
                              <p className="text-sm font-medium text-[#111111] dark:text-[#f3f3f3]">Applying custom instructions...</p>
                            </div>
                          )}

                          {/* Fullscreen Button */}
                          {resultTab !== 'singles' && (
                            <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                              <button 
                                onClick={() => setFullscreenImage(
                                  resultTab === 'outfit' ? results.breakdown : 
                                  resultTab === 'environment' ? results.environment : 
                                  resultTab === 'photoshoot' ? results.photoshoot :
                                  results.candidFull
                                )}
                                className="bg-white/90 dark:bg-black/90 backdrop-blur p-2 rounded-md hover:bg-white dark:hover:bg-black text-[#111111] dark:text-[#f3f3f3] shadow-sm transition-all"
                              >
                                <Maximize2 size={18} />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Action Bar */}
                        <div className="mt-6 flex items-center justify-between">
                          <div>
                            <h3 className="font-medium text-[#111111] dark:text-[#f3f3f3]">
                              {resultTab === 'outfit' && "Outfit Breakdown"}
                              {resultTab === 'environment' && "Environment Match"}
                              {resultTab === 'photoshoot' && "3×3 Contact Sheet"}
                              {resultTab === 'singles' && "Individual HD Shots"}
                              {resultTab === 'candid' && "Full Body Candid"}
                              {resultTab === 'captions' && "AI Written Captions"}
                            </h3>
                            <p className="text-xs text-[#6F6F6F] dark:text-[#a1a1aa] mt-1">Ratio: {aspectRatio} {resultTab !== 'captions' && '• High Res'}</p>
                          </div>
                          <div className="flex gap-3">
                            {resultTab !== 'captions' && (
                              <button 
                                onClick={() => setShowRegenModal(true)}
                                disabled={isRegenerating}
                                className="px-4 py-2 text-sm border border-[#E5E5E5] dark:border-[#333333] text-[#111111] dark:text-[#f3f3f3] rounded-md hover:border-[#111111] dark:hover:border-[#f3f3f3] transition-colors flex items-center gap-2 disabled:opacity-50"
                              >
                                <RefreshCw size={16} className={isRegenerating ? "animate-spin" : ""} /> {resultTab === 'singles' ? 'Regen All Singles' : 'Regenerate'}
                              </button>
                            )}
                            {resultTab !== 'captions' && resultTab !== 'singles' && (
                              <button 
                                onClick={() => {
                                  const currentImg = 
                                    resultTab === 'outfit' ? results.breakdown : 
                                    resultTab === 'environment' ? results.environment : 
                                    resultTab === 'photoshoot' ? results.photoshoot :
                                    results.candidFull;
                                  handleDownload(currentImg, `${resultTab}-generation.jpg`);
                                }}
                                className="px-4 py-2 text-sm bg-[#111111] dark:bg-[#f3f3f3] text-white dark:text-[#111111] rounded-md hover:bg-black/90 dark:hover:bg-white transition-colors flex items-center gap-2"
                              >
                                <Download size={16} /> Download
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            
            <div className="max-w-4xl mx-auto py-12">
              <h1 className="text-3xl font-medium mb-8 text-[#111111] dark:text-[#f3f3f3]">History</h1>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {status !== 'done' ? (
                  <div className="col-span-full py-24 flex flex-col items-center text-center text-[#6F6F6F] dark:text-[#a1a1aa]">
                    <Clock size={40} className="mb-4 opacity-20" />
                    <p className="text-lg text-[#111111] dark:text-[#f3f3f3] mb-2">No outfit breakdowns yet.</p>
                    <p className="text-sm">Upload a photo to start creating your first editorial.</p>
                    <button 
                      onClick={() => setActiveTab('create')}
                      className="mt-6 px-6 py-2 bg-[#111111] dark:bg-[#f3f3f3] text-white dark:text-[#111111] rounded-md text-sm font-medium hover:bg-black/90 dark:hover:bg-white"
                    >
                      Go to Create
                    </button>
                  </div>
                ) : (
                  <div 
                    className="bg-white dark:bg-[#1a1a1a] border border-[#E5E5E5] dark:border-[#333333] p-4 rounded-xl cursor-pointer hover:border-[#111111] dark:hover:border-[#f3f3f3] transition-colors group"
                    onClick={() => setActiveTab('create')}
                  >
                    <div className="aspect-square bg-[#F7F7F5] dark:bg-[#0a0a0a] rounded-lg mb-4 overflow-hidden">
                      {results.breakdown && <img src={results.breakdown} alt="Thumbnail" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />}
                    </div>
                    <h3 className="font-medium text-sm text-[#111111] dark:text-[#f3f3f3]">Recent Generation</h3>
                    <div className="flex items-center justify-between mt-2 text-xs text-[#6F6F6F] dark:text-[#a1a1aa]">
                      <span>Just now</span>
                      <span>{aspectRatio}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>

        {showRegenModal && (
          <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center animate-in fade-in duration-200 px-4">
            <div className="bg-white dark:bg-[#1a1a1a] border border-[#E5E5E5] dark:border-[#333333] rounded-xl w-full max-w-lg p-6 shadow-2xl">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-[#111111] dark:text-[#f3f3f3]">Custom Regeneration</h3>
                <button onClick={() => setShowRegenModal(false)} className="text-[#6F6F6F] hover:text-[#111111] dark:hover:text-[#f3f3f3] transition-colors">
                  <X size={20} />
                </button>
              </div>
              <p className="text-sm text-[#6F6F6F] dark:text-[#a1a1aa] mb-5 leading-relaxed">
                Add specific instructions to guide the AI for this specific image. For example, specify a background setting, lighting style, or mood.
              </p>
              <textarea
                value={regenPrompt}
                onChange={(e) => setRegenPrompt(e.target.value)}
                placeholder="e.g., Change the environment to a minimal concrete art gallery with soft natural light..."
                className="w-full bg-[#F7F7F5] dark:bg-[#0a0a0a] border border-[#E5E5E5] dark:border-[#333333] rounded-lg p-4 text-sm text-[#111111] dark:text-[#f3f3f3] focus:outline-none focus:border-[#111111] dark:focus:border-[#f3f3f3] transition-colors mb-6 min-h-[120px] resize-none"
              />
              <div className="flex gap-3 justify-end">
                <button 
                  onClick={() => setShowRegenModal(false)}
                  className="px-5 py-2.5 text-sm font-medium text-[#6F6F6F] dark:text-[#a1a1aa] hover:text-[#111111] dark:hover:text-[#f3f3f3] transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleTargetedRegenerate}
                  className="px-5 py-2.5 text-sm bg-[#111111] dark:bg-[#f3f3f3] text-white dark:text-[#111111] rounded-md hover:bg-black/90 dark:hover:bg-white font-medium flex items-center gap-2 transition-colors"
                >
                  <RefreshCw size={16} /> Regenerate Target
                </button>
              </div>
            </div>
          </div>
        )}

        {fullscreenImage && (
          <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center animate-in fade-in duration-200">
            <button 
              onClick={() => setFullscreenImage(null)}
              className="absolute top-6 right-6 text-white/70 hover:text-white transition-colors"
            >
              <X size={32} />
            </button>
            <img 
              src={fullscreenImage} 
              alt="Fullscreen preview" 
              className="max-w-[90vw] max-h-[90vh] object-contain"
            />
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4">
              <button 
                onClick={() => handleDownload(fullscreenImage, 'fullscreen-download.jpg')}
                className="bg-white text-black px-6 py-3 rounded-full text-sm font-medium flex items-center gap-2 hover:bg-gray-200 transition-colors"
              >
                <Download size={18} /> Save Image
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
import { useNavigate } from 'react-router-dom';

export default function FailureScreen({ onRestart }) {
  const navigate = useNavigate();

  return (
    <div className="max-w-2xl mx-auto py-8 text-center flex flex-col items-center">
      {/* Main Dark Card matching the original layout with dark background */}
      <div
        className="w-full rounded-2xl relative shadow-2xl overflow-hidden flex flex-col text-left mb-6 p-8 border border-zinc-800 bg-zinc-900 text-zinc-100"
      >
        {/* Top visual warning stripe */}
        <div className="absolute top-0 left-0 right-0 h-[4px] bg-[#EF4444]" />

        {/* Illustration & Status */}
        <div className="flex flex-col items-center text-center mt-4 mb-6">
          {/* Custom SVG Sad Robot - Brightened for dark mode */}
          <div className="w-28 h-28 mb-4 relative flex items-center justify-center">
            {/* Subtle bright glow behind robot */}
            <div className="absolute inset-0 bg-gradient-to-tr from-red-500/20 via-sky-500/20 to-amber-500/20 rounded-full blur-lg" />

            <svg viewBox="0 0 100 100" fill="none" className="w-full h-full relative z-10 drop-shadow-md">
              {/* Cap / Hat (Bright Royal Blue & Gold Accent) */}
              <path d="M25 35 C25 20, 75 20, 75 35 Z" fill="#3B82F6" />
              <rect x="35" y="32" width="30" height="4" fill="#FBBF24" rx="1" />
              {/* Cap peak */}
              <path d="M20 35 L80 35 L75 39 L25 39 Z" fill="#2563EB" />
              
              {/* Robot Face / Head (Bright Metallic Slate) */}
              <rect x="30" y="39" width="40" height="32" rx="6" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="1.5" />
              {/* Screen Display */}
              <rect x="34" y="43" width="32" height="24" rx="4" fill="#0F172A" />
              
              {/* Glowing Red Eyes */}
              <circle cx="43" cy="53" r="3.5" fill="#FF4D4D" className="animate-pulse" />
              <circle cx="57" cy="53" r="3.5" fill="#FF4D4D" className="animate-pulse" />
              
              {/* Sad Mouth (Crisp White) */}
              <path d="M44 63 Q50 58 56 63" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              
              {/* Speech bubble "Ôi..." - Perfectly Centered */}
              <g transform="translate(62, 10)">
                <rect x="0" y="0" width="28" height="17" rx="8.5" fill="#FFFFFF" filter="drop-shadow(0px 2px 4px rgba(0,0,0,0.35))" />
                <path d="M5 15 L1 20 L9 15 Z" fill="#FFFFFF" />
                <text x="14" y="9.5" textAnchor="middle" dominantBaseline="middle" fontSize="9" fontWeight="800" fill="#0F172A" fontFamily="sans-serif">
                  Ôi...
                </text>
              </g>
            </svg>
          </div>

          <h2 className="text-white font-bold text-2xl tracking-tight">Xuất vé thất bại</h2>
        </div>

        {/* Text descriptions matching the original layout */}
        <div className="flex flex-col gap-4 text-zinc-300 text-sm leading-relaxed px-2 font-medium">
          <p>
            Trường hợp giao dịch chưa thành công, quý khách vui lòng không thực hiện giao dịch online lần nữa và tới rạp <span className="font-bold text-white">SO MOVING Cinema</span> gần nhất để mua vé.
          </p>
          <p>
            Việc phản hồi tới quý khách có thể bị chậm trễ, mong quý khách thông cảm và kiên nhẫn cùng nhân viên CSKH của SO MOVING Cinema.
          </p>
          <p>
            Chúng tôi cam kết sẽ hoàn lại <span className="font-bold text-[#EF4444]">100%</span> giá trị giao dịch lỗi đã bị trừ tiền sau khi đội ngũ CSKH kiểm tra và xác nhận. Vui lòng gửi thông tin giao dịch lỗi về email <a href="mailto:support@somoving.vn" className="text-red-400 hover:underline">support@somoving.vn</a> hoặc tin nhắn trang fanpage <a href="https://www.facebook.com/somovingcinema" target="_blank" rel="noreferrer" className="text-red-400 hover:underline">https://www.facebook.com/somovingcinema</a>
          </p>
        </div>

        {/* Home Action Button inside card */}
        <div className="flex justify-center mt-8">
          <button
            onClick={() => navigate('/')}
            className="px-8 py-3 rounded-lg text-white font-bold text-sm transition-all cursor-pointer hover:bg-opacity-90 bg-[#CF0F47]"
          >
            Quay Về Trang Chủ
          </button>
        </div>
      </div>

      {/* Try again from beginning button outside the card */}
      <button
        onClick={onRestart}
        className="w-full bg-[#1C1C1E] hover:bg-[#2C2C2E] border border-white/10 text-white py-3.5 rounded-xl text-sm font-bold transition-all cursor-pointer mt-2"
      >
        Hủy giao dịch & đặt lại
      </button>
    </div>
  );
}

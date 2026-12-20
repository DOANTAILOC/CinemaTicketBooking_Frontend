import { useState, useRef, useEffect } from 'react';
import { Maximize2, X, Check } from 'lucide-react';

/**
 * ExpandableTextarea - A textarea with an expand button to open a full-screen modal editor.
 * Props are identical to a regular <textarea>, plus:
 *   - label: string shown in the modal title bar (optional)
 */
export default function ExpandableTextarea({ label, className = '', style = {}, rows = 3, ...props }) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const modalRef = useRef(null);
  const modalTextareaRef = useRef(null);

  const open = () => {
    setDraft(props.value ?? '');
    setExpanded(true);
  };

  const cancel = () => setExpanded(false);

  const confirm = () => {
    if (props.onChange) {
      // Simulate a synthetic event
      props.onChange({ target: { value: draft } });
    }
    setExpanded(false);
  };

  // Focus modal textarea when opened
  useEffect(() => {
    if (expanded && modalTextareaRef.current) {
      modalTextareaRef.current.focus();
      const len = modalTextareaRef.current.value.length;
      modalTextareaRef.current.setSelectionRange(len, len);
    }
  }, [expanded]);

  // Close on Escape
  useEffect(() => {
    if (!expanded) return;
    const handler = (e) => {
      if (e.key === 'Escape') cancel();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [expanded]);

  return (
    <>
      {/* Inline textarea with expand button */}
      <div className="relative group/expander">
        <textarea
          {...props}
          rows={rows}
          className={className}
          style={style}
        />
        <button
          type="button"
          title="Mở rộng để chỉnh sửa"
          onClick={open}
          className="absolute top-2 right-2 z-10 p-1 rounded-md text-zinc-500 hover:text-white hover:bg-white/10 transition-all opacity-0 group-hover/expander:opacity-100"
          tabIndex={-1}
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Expanded modal overlay */}
      {expanded && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-8"
          style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) cancel(); }}
        >
          <div
            ref={modalRef}
            className="w-full max-w-3xl flex flex-col rounded-2xl shadow-2xl overflow-hidden"
            style={{ background: '#111', border: '1px solid rgba(255,255,255,0.1)', maxHeight: '85vh' }}
          >
            {/* Modal header */}
            <div className="flex items-center justify-between px-4 py-3 border-b"
              style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                {label ? `Chỉnh sửa: ${label}` : 'Chỉnh sửa nội dung'}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">{draft.length} ký tự</span>
                <button
                  type="button"
                  onClick={cancel}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 transition-all"
                  title="Hủy (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal body: large textarea */}
            <textarea
              ref={modalTextareaRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={props.placeholder}
              className="flex-1 w-full text-sm text-white px-4 py-3 focus:outline-none resize-none"
              style={{ background: 'transparent', minHeight: '320px', maxHeight: '60vh' }}
            />

            {/* Modal footer */}
            <div className="flex justify-end gap-2 px-4 py-3 border-t"
              style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
              <button
                type="button"
                onClick={cancel}
                className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-400 border hover:text-white transition-all"
                style={{ borderColor: 'rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)' }}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={confirm}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white transition-all"
                style={{ background: '#CF0F47' }}
              >
                <Check className="w-3.5 h-3.5" />
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

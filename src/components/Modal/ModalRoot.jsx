import React, { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { ObservatoryModal } from './ObservatoryModal.jsx';
import { HelpManualModal } from './HelpManualModal.jsx';

const MODAL_REGISTRY = {
  OBSERVATORY: ObservatoryModal,
  HELP: HelpManualModal
};

export function ModalRoot() {
  const activeModal = useAppStore((s) => s.activeModal);
  const closeModal = useAppStore((s) => s.closeModal);
  const backdropDownRef = useRef(false);

  useEffect(() => {
    if (!activeModal) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, closeModal]);

  if (!activeModal) return null;
  const ModalComponent = MODAL_REGISTRY[activeModal];
  if (!ModalComponent) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6"
      onMouseDown={(e) => {
        backdropDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && backdropDownRef.current) {
          closeModal();
        }
        backdropDownRef.current = false;
      }}
    >
      <div
        className="w-full max-w-4xl max-h-full flex flex-col overflow-hidden rounded-lg"
        style={{ background: 'var(--panel-bg)', border: '1px solid var(--border)', color: 'var(--text-main)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalComponent onClose={closeModal} />
      </div>
    </div>
  );
}

export default ModalRoot;

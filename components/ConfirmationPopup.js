import React, { useEffect, useRef } from "react";
import { Transition } from "@headlessui/react";

const ConfirmationPopup = ({ isOpen, onClose, message, success = false }) => {
  const button = useRef(null), before = useRef(null);
  // Put the keyboard back where it was once this closes.
  useEffect(() => {
    if (isOpen) { before.current = document.querySelector("#contact_form [type=submit]"); return; }
    before.current?.focus();
    before.current = null;
  }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return undefined;
    const close = (e) => {
      if (e.key === "Escape") onClose();
      // Close is the only control in here, so Tab has nowhere else to go.
      if (e.key === "Tab") { e.preventDefault(); button.current?.focus(); }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  });

  return (
    <Transition show={isOpen} as="div">
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <Transition.Child
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0">
            <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
          </div>
        </Transition.Child>

        <Transition.Child
          enter="ease-out duration-300"
          enterFrom="opacity-0 scale-95"
          enterTo="opacity-100 scale-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100 scale-100"
          leaveTo="opacity-0 scale-95"
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="form-result"
            className={`relative mx-4 ${success ? "bg-lime-800" : "bg-red-700"} p-8 rounded-md shadow-md`}
          >
            <div id="form-result" className="text-lg text-white font-semibold mb-4">
              {message}
            </div>
            <button
              ref={button}
              type="button"
              autoFocus
              onClick={onClose}
              className="px-4 py-2 bg-white text-gray-900 font-semibold rounded-md"
            >
              Close
            </button>
          </div>
        </Transition.Child>
      </div>
    </Transition>
  );
};

export default ConfirmationPopup;

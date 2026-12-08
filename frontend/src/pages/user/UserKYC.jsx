import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ShieldCheck,
  Upload,
  CheckCircle2,
  FileText,
  X,
  CreditCard,
  UserCheck,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  FileCheck,
} from 'lucide-react';

export const UserKYC = () => {
  const { currentUser, submitKYC } = useApp();

  const [currentStep, setCurrentStep] = useState(1); // 1: ID Proof, 2: PAN Card, 3: Document Upload
  const [documentType, setDocumentType] = useState('Aadhaar Card');
  const [documentNo, setDocumentNo] = useState('');
  const [panNo, setPanNo] = useState('');
  const [documentFile, setDocumentFile] = useState(null);
  const [documentDataUrl, setDocumentDataUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    setUploadError('');
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) && file.type !== 'application/pdf') {
      setUploadError('Only JPG, PNG, WEBP or PDF files are supported.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('File is larger than 10 MB.');
      return;
    }
    setDocumentFile(file);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    const reader = new FileReader();
    reader.onload = () => setDocumentDataUrl(String(reader.result || ''));
    reader.onerror = () => setUploadError('The file could not be read. Please try another.');
    reader.readAsDataURL(file);
  };

  const clearFile = () => {
    setDocumentFile(null);
    setDocumentDataUrl('');
    setPreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const validateStep1 = () => {
    setUploadError('');
    if (!documentNo.trim() || documentNo.trim().length < 6) {
      setUploadError('Please enter a valid Government Document / Aadhaar number.');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    setUploadError('');
    const cleanPan = panNo.trim().toUpperCase();
    if (!cleanPan || !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
      setUploadError('Please enter a valid 10-character Indian Income Tax PAN (e.g. ABCDE1234F).');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep1() || !validateStep2()) return;
    if (!documentDataUrl) {
      setUploadError('Please attach an image or PDF proof of your identity document.');
      return;
    }

    setIsSubmitting(true);
    const result = await submitKYC({
      documentType,
      documentNo: documentNo.trim(),
      panNo: panNo.trim().toUpperCase(),
      documentUrl: documentDataUrl,
    });
    setIsSubmitting(false);

    if (!result.success) {
      setUploadError(result.error || 'Submission failed');
      return;
    }
    setSubmitted(true);
    clearFile();
  };

  const isVerified = currentUser?.kycStatus === 'verified';
  const isPending = currentUser?.kycStatus === 'pending' || submitted;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200">
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
          KYC Verification
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Required for bank and crypto withdrawals
        </p>
      </div>

      <div className="max-w-2xl mx-auto rounded-xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`p-3 rounded-xl ${
                isVerified
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : isPending
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              <ShieldCheck size={26} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Current Verification Status
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                {isVerified
                  ? 'Your identity is fully verified. Bank withdrawals and Forex USDT contracts are unlocked.'
                  : isPending
                  ? 'Documents submitted and undergoing compliance officer review.'
                  : 'Complete the 3-step verification below to enable withdrawals.'}
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              isVerified
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : isPending
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {isVerified ? 'VERIFIED' : isPending ? 'PENDING' : 'NOT SUBMITTED'}
          </span>
        </div>

        {isVerified ? (
          <div className="p-6 text-center space-y-2.5 bg-slate-50 rounded-lg border border-slate-200">
            <CheckCircle2 size={36} strokeWidth={1.75} className="mx-auto text-emerald-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Identity Verified
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              PMLA/AML verification complete. Deposits, Forex USDT plans, and withdrawals are enabled.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Step Progress Bar (Work 3.4) */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              {[
                { step: 1, title: 'ID Proof' },
                { step: 2, title: 'Income Tax PAN' },
                { step: 3, title: 'Document Upload' },
              ].map((s) => (
                <div key={s.step} className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-bold transition ${
                      currentStep === s.step
                        ? 'bg-slate-900 text-white shadow-xs'
                        : currentStep > s.step
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {currentStep > s.step ? '✓' : s.step}
                  </div>
                  <span
                    className={`text-xs font-semibold hidden sm:inline ${
                      currentStep === s.step ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {s.title}
                  </span>
                </div>
              ))}
            </div>

            {uploadError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Step 1: ID Proof */}
              {currentStep === 1 && (
                <div className="space-y-4 animate-in fade-in">
                  <div>
                    <label htmlFor="user-kyc-doc-type" className="block text-slate-700 font-semibold mb-1 text-xs uppercase tracking-wider">
                      Document Type *
                    </label>
                    <select
                      id="user-kyc-doc-type"
                      name="kycDocType"
                      value={documentType}
                      onChange={(e) => setDocumentType(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900"
                    >
                      <option value="Aadhaar Card">Aadhaar Card (UIDAI 12-Digit)</option>
                      <option value="Passport">Passport (Republic of India)</option>
                      <option value="Voter ID">Election Commission Voter ID</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="user-kyc-doc-no" className="block text-slate-700 font-semibold mb-1 text-xs uppercase tracking-wider">
                      {documentType} Number *
                    </label>
                    <input
                      id="user-kyc-doc-no"
                      name="kycDocNo"
                      type="text"
                      required
                      placeholder="e.g. 5421 9820 1192"
                      value={documentNo}
                      onChange={(e) => setDocumentNo(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Must match the name on your Gold FX profile: <strong>{currentUser?.name}</strong>.
                    </p>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (validateStep1()) setCurrentStep(2);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-xs transition flex items-center gap-2"
                    >
                      <span>Continue to PAN Details</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 2: Income Tax PAN Card */}
              {currentStep === 2 && (
                <div className="space-y-4 animate-in fade-in">
                  <div>
                    <label htmlFor="user-kyc-pan-no" className="block text-slate-700 font-semibold mb-1 text-xs uppercase tracking-wider">
                      Permanent Account Number (PAN) *
                    </label>
                    <input
                      id="user-kyc-pan-no"
                      name="kycPanNo"
                      type="text"
                      required
                      maxLength={10}
                      placeholder="e.g. ABCDE1234F"
                      value={panNo}
                      onChange={(e) => setPanNo(e.target.value.toUpperCase())}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono uppercase text-slate-900 font-bold tracking-wider focus:outline-none focus:border-slate-900"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      10-character alphanumeric code issued by the Income Tax Department of India.
                    </p>
                  </div>

                  <div className="flex justify-between items-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setUploadError('');
                        setCurrentStep(1);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition flex items-center gap-1.5"
                    >
                      <ArrowLeft size={14} />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (validateStep2()) setCurrentStep(3);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-xs transition flex items-center gap-2"
                    >
                      <span>Continue to Document Upload</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3: Document Proof Upload */}
              {currentStep === 3 && (
                <div className="space-y-4 animate-in fade-in">
                  <div>
                    <label htmlFor="user-kyc-doc-file" className="block text-slate-700 font-semibold mb-1 text-xs uppercase tracking-wider">
                      Upload Aadhaar / ID Proof Document *
                    </label>
                    <input
                      id="user-kyc-doc-file"
                      name="kycDocFile"
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleFile}
                      className="hidden"
                    />
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="p-8 border-2 border-dashed border-slate-300 hover:border-slate-400 rounded-2xl bg-slate-50 text-center cursor-pointer space-y-2 transition"
                    >
                      {documentFile ? (
                        <>
                          {previewUrl && documentFile.type.startsWith('image/') && (
                            <img
                              src={previewUrl}
                              alt="Document preview"
                              className="h-28 mx-auto rounded-lg border border-slate-200 shadow-sm"
                            />
                          )}
                          <p className="text-sm font-semibold text-slate-900 flex items-center justify-center gap-2">
                            <FileText size={16} /> {documentFile.name}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                clearFile();
                              }}
                              className="p-1 rounded-md text-rose-600 hover:bg-rose-50"
                              title="Remove document"
                            >
                              <X size={14} />
                            </button>
                          </p>
                        </>
                      ) : (
                        <>
                          <Upload size={28} className="mx-auto text-slate-500" />
                          <p className="text-sm font-semibold text-slate-900">
                            Click to select your {documentType} file
                          </p>
                          <p className="text-xs text-slate-500">
                            Supported: Clear JPG, PNG, or PDF (Max 10 MB)
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Summary Review Card */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <span className="font-bold text-slate-700 block text-[11px] uppercase tracking-wider">
                      Submission Preview:
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-slate-600 pt-1">
                      <div>
                        Document: <strong>{documentType}</strong>
                      </div>
                      <div>
                        ID No: <strong className="font-mono">{documentNo}</strong>
                      </div>
                      <div>
                        PAN: <strong className="font-mono">{panNo}</strong>
                      </div>
                      <div>
                        File: <strong>{documentFile ? documentFile.name : 'Not attached'}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setUploadError('');
                        setCurrentStep(2);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition flex items-center gap-1.5"
                    >
                      <ArrowLeft size={14} />
                      <span>Back</span>
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || !documentDataUrl}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {isSubmitting ? (
                        'Submitting...'
                      ) : (
                        <>
                          <CheckCircle2 size={14} />
                          <span>Submit KYC for Verification</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

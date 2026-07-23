"use client";

import { useState } from "react";
import Modal from ".";
import Button from "../Button";
import TextInput from "../TextInput/TextInput";
import { sanitizeInput } from "@/utils/sanitizeBlogHtml";

type FeedbackFormErrors = {
  rating?: string;
  feedback?: string;
  name?: string;
  mobile?: string;
  email?: string;
};

type UserFeedbackPayload = {
  rating: number | null;
  feedback: string;
  name?: string;
  mobile?: string;
  email?: string;
};

type UserFeedbackModalProps = {
  open: boolean;
  onClose: () => void;
  isGuest?: boolean;
  onSubmit?: (data: UserFeedbackPayload) => void;
};

export default function UserFeedbackModal({
  open,
  onClose,
  isGuest = false,
  onSubmit,
}: UserFeedbackModalProps) {
  const [rating, setRating] = useState<number | null>(10);
  const [feedback, setFeedback] = useState("");
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    email: "",
  });
  const [errors, setErrors] = useState<FeedbackFormErrors>({});
  /** Honeypot field — left empty by humans; bots often fill hidden inputs. */
  const [honeypot, setHoneypot] = useState("");

  const validate = () => {
    const newErrors: FeedbackFormErrors = {};

    if (!rating) {
      newErrors.rating = "Rating is required";
    }

    if (!feedback.trim()) {
      newErrors.feedback = "Feedback is required";
    }

    if (isGuest) {
      if (!form.name.trim()) {
        newErrors.name = "Name is required";
      }

      if (!form.mobile.trim()) {
        newErrors.mobile = "Mobile is required";
      } else if (!/^[0-9]{10}$/.test(form.mobile)) {
        newErrors.mobile = "Enter valid 10 digit mobile number";
      }

      if (!form.email.trim()) {
        newErrors.email = "Email is required";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        newErrors.email = "Enter valid email";
      }
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (honeypot.trim()) return;
    if (!validate()) return;

    const payload = {
      rating,
      feedback,
      ...(isGuest && form),
    };

    onSubmit?.(payload);
    onClose();
  };

  const handleChange = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));

    setErrors((prev) => ({
      ...prev,
      [key]: "",
    }));
  };

  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} width="lg">
      <div className="space-y-5">
        <input
          type="text"
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />

        {/* Rating Indicator Line */}
        <div className="w-full flex h-1 mb-6 overflow-hidden rounded-full">
          <div className="flex-1 bg-red-500" />
          <div className="flex-1 bg-yellow-400" />
          <div className="flex-1 bg-green-500" />
        </div>

        {/* Rating Circles */}
        <div className="flex justify-between">
          {Array.from({ length: 10 }).map((_, i) => {
            const value = i + 1;

            return (
              <button
                key={value}
                onClick={() => setRating(value)}
                className={`w-14 h-14 rounded-full text-lg font-medium transition-all
        ${
          rating === value
            ? "bg-blue-600 text-white"
            : "bg-gray-200 text-gray-700"
        }`}
              >
                {value}
              </button>
            );
          })}
        </div>

        {/* Feedback */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-gray-700">
              Write Feedback <span className="text-red-500">*</span>
            </label>

            <span
              className={`text-xs ${
                feedback.length > 250
                  ? "text-red-600"
                  : feedback.length >= 200
                    ? "text-green-600"
                    : "text-gray-500"
              }`}
            >
              {feedback.length}/250
            </span>
          </div>

          <textarea
            value={feedback}
            maxLength={250}
            onChange={(e) => {
              setFeedback(sanitizeInput(e.target.value));
              setErrors((prev) => ({ ...prev, feedback: "" }));
            }}
            placeholder="Write here (max 250 characters)"
            rows={4}
            className={`
      w-full resize-none rounded-md border px-3 py-2 text-sm
      ${
        errors.feedback
          ? "border-red-500 focus:ring-1 focus:ring-red-500"
          : "border-gray-300 focus:ring-1 focus:ring-gray-400"
      }
      focus:outline-none
    `}
          />

          {errors.feedback && (
            <p className="text-xs text-red-600 mt-1">{errors.feedback}</p>
          )}
        </div>

        {/* Guest Fields */}
        {isGuest && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <TextInput
              type="text"
              placeholder="Name*"
              value={form.name}
              onChange={(e) => handleChange("name", e)}
              label=""
              error={errors.name}
            />
            <TextInput
              type="text"
              placeholder="Mobile*"
              value={form.mobile}
              onChange={(e) => handleChange("mobile", e)}
              label=""
              error={errors.mobile}
            />
            <TextInput
              type="email"
              placeholder="Email*"
              value={form.email}
              onChange={(e) => handleChange("email", e)}
              label=""
              error={errors.email}
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-3">
          <Button onClick={onClose} variant="outlined">
            Close
          </Button>
          <Button onClick={handleSubmit}>Submit</Button>
        </div>
      </div>
    </Modal>
  );
}

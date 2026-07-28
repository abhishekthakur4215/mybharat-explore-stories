"use client";

import clsx from "clsx";
import { useState } from "react";

import { sanitizeInput } from "@/utils/sanitizeBlogHtml";

import Button from "../Button";
import TextInput from "../TextInput/TextInput";
import styles from "../ui-shared.module.css";
import Modal from ".";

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

  const counterClass =
    feedback.length > 250
      ? styles.counterError
      : feedback.length >= 200
        ? styles.counterOk
        : styles.counterWarn;

  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} width="lg">
      <div className={styles.feedbackRoot}>
        <input
          type="text"
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className={styles.honeypot}
        />

        <div className={styles.ratingBar}>
          <div className={styles.ratingBarRed} />
          <div className={styles.ratingBarYellow} />
          <div className={styles.ratingBarGreen} />
        </div>

        <div className={styles.ratingRow}>
          {Array.from({ length: 10 }).map((_, i) => {
            const value = i + 1;

            return (
              <button
                key={value}
                type="button"
                onClick={() => setRating(value)}
                className={clsx(
                  styles.ratingBtn,
                  rating === value && styles.ratingBtnActive,
                )}
              >
                {value}
              </button>
            );
          })}
        </div>

        <div className={styles.feedbackField}>
          <div className={styles.feedbackLabelRow}>
            <label className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
              Write Feedback <span className={styles.required}>*</span>
            </label>

            <span className={counterClass}>{feedback.length}/250</span>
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
            className={clsx(
              styles.feedbackTextarea,
              errors.feedback && styles.feedbackTextareaInvalid,
            )}
          />

          {errors.feedback ? (
            <p className={styles.errorText}>{errors.feedback}</p>
          ) : null}
        </div>

        {isGuest ? (
          <div className={styles.guestGrid}>
            <TextInput
              type="text"
              placeholder="Name*"
              value={form.name}
              onChange={(value) => handleChange("name", value)}
              label=""
              error={errors.name}
            />
            <TextInput
              type="text"
              placeholder="Mobile*"
              value={form.mobile}
              onChange={(value) => handleChange("mobile", value)}
              label=""
              error={errors.mobile}
            />
            <TextInput
              type="email"
              placeholder="Email*"
              value={form.email}
              onChange={(value) => handleChange("email", value)}
              label=""
              error={errors.email}
            />
          </div>
        ) : null}

        <div className={styles.actions}>
          <Button type="button" onClick={onClose} variant="outlined">
            Close
          </Button>
          <Button type="button" onClick={handleSubmit}>
            Submit
          </Button>
        </div>
      </div>
    </Modal>
  );
}

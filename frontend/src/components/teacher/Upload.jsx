import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { scanSheetFile, reportToResultPayload } from "../../lib/scan";
import { saveResultAxiosFunction, getQuizzesAxiosFunction } from "../../service/api";

const uploadSchema = z.object({
  sheetPhoto: z.any().refine((files) => files && files.length > 0, "Sheet photo is required"),
});

const STEPS = [
  { id: "qr", label: "QR decode — answer key from the sheet" },
  { id: "bubbles", label: "Alignment + bubble grid — Part I + Part II" },
  { id: "ocr", label: "OCR — student name and Reg#" },
  { id: "grade", label: "Grade — compare answers with the key" },
];

export default function Upload() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(uploadSchema),
    defaultValues: { sheetPhoto: undefined },
  });

  const [step, setStep] = useState("");
  const [scan, setScan] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [savedResult, setSavedResult] = useState(null);

  const currentStep = STEPS.findIndex((item) => item.id === step);

  async function onUploadSubmit(data) {
    setMessage("");
    setScan(null);
    setSavedResult(null);
    setStep("qr");

    try {
      const result = await scanSheetFile(data.sheetPhoto[0], {
        ocr: true,
        onStep: setStep,
      });

      setScan(result);
      setStep("done");

      if (!result.key) {
        setMessage("QR/key not detected. Use a sheet with a valid quiz QR.");
      } else if (result.omr?.method === "failed") {
        setMessage("Sheet alignment failed. Make sure all 4 corner marks are visible.");
      } else if (!result.student?.regNo) {
        setMessage("OCR could not read the Reg#. The result cannot be saved until it is readable.");
      }
    } catch (error) {
      console.error(error);
      setMessage("Scan failed: " + (error.message || error));
      setStep("");
    }
  }

  async function saveResult() {
    if (!scan?.report) return;

    setSaving(true);
    setMessage("");
    setSavedResult(null);

    try {
      const quizzesResponse = await getQuizzesAxiosFunction();
      const quizzes = quizzesResponse.data || [];
      const quizDoc = quizzes.find(
        (quiz) => quiz.title === scan.key?.title && quiz.set === scan.key?.set
      );

      const payload = reportToResultPayload({ scan, quizDoc });

      if (!payload) {
        setMessage("Could not build the result payload.");
        return;
      }

      if (!payload.registrationNumber) {
        setMessage("Registration number missing. Make sure OCR can read the Reg# before saving.");
        return;
      }

      const response = await saveResultAxiosFunction(payload);
      setSavedResult(response.data?.data || null);
      setMessage(
        response.data?.replaced
          ? "Previous scan for this student was replaced."
          : "Result saved successfully."
      );
    } catch (error) {
      console.error(error);
      setMessage(error.response?.data?.error?.message || "Failed to save result.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h2 className="mb-1">Upload &amp; Scan</h2>
      <p className="text-muted mb-4">Grade a single scanned answer sheet.</p>

      <div className="card mb-4">
        <div className="card-body">
          <form onSubmit={handleSubmit(onUploadSubmit)}>
            <label className="form-label">Sheet photo</label>
            <input
              className="form-control mb-3"
              type="file"
              accept="image/*"
              {...register("sheetPhoto")}
            />
            {errors.sheetPhoto && (
              <span className="text-danger d-block mb-3">
                {errors.sheetPhoto.message}
              </span>
            )}

            <div className="d-flex gap-2">
              <button
                type="submit"
                className="btn btn-warning px-4"
                disabled={step !== "" && step !== "done"}
              >
                {step !== "" && step !== "done" ? "Scanning..." : "Scan & grade"}
              </button>
              <a href="#" className="btn btn-outline-warning">
                Generate blank sheet
              </a>
            </div>
          </form>
        </div>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <ul className="list-unstyled mb-0">
            {STEPS.map((item, index) => {
              const done = step === "done" || index < currentStep;
              const active = step === item.id;
              const icon = done
                ? "bi-check-circle-fill"
                : active
                  ? "bi-arrow-repeat"
                  : "bi-circle";

              return (
                <li className="mb-1" key={item.id}>
                  <i
                    className={`bi ${icon} me-2`}
                    style={{ color: done || active ? "#a8763e" : "#adb5bd" }}
                  ></i>
                  {item.label}
                </li>
              );
            })}
          </ul>

          {step === "done" && scan?.report && (
            <div className="alert alert-success text-center mt-3 mb-0" role="alert">
              Sheet graded — review the detected values below, then save.
            </div>
          )}
        </div>
      </div>

      {message && (
        <div className={`alert ${savedResult ? "alert-success" : "alert-warning"}`}>
          {message}
        </div>
      )}

      {scan?.report && (
        <div className="card mb-4">
          <div className="card-body">
            <h6 className="mb-3">Detected sheet</h6>

            <p className="mb-1">
              <strong>Quiz:</strong> {scan.key?.title} ({scan.key?.set})
            </p>
            <p className="mb-1">
              <strong>Name:</strong> {scan.student?.name || "Not detected"}
            </p>
            <p className="mb-1">
              <strong>Reg#:</strong> {scan.student?.regNo || "Not detected"}
            </p>
            <p className="mb-1">
              <strong>Score:</strong> {scan.report.totalMarks}/{scan.report.maxMarks} (
              {scan.report.percentage}%)
            </p>
            <p className="mb-1">
              <strong>Grade:</strong> {scan.report.grade}
            </p>
            <p className="mb-1">
              <strong>Alignment:</strong> {scan.omr?.method || "unknown"}
            </p>
            <p className="mb-3">
              <strong>OCR confidence:</strong> {scan.student?.confidence ?? 0}%
            </p>

            {scan.report.flags?.length > 0 && (
              <p className="text-danger">
                <strong>Flags:</strong> {scan.report.flags.join(", ")}
              </p>
            )}

            <button
              className="btn btn-warning"
              onClick={saveResult}
              disabled={saving || !scan.student?.regNo}
            >
              {saving ? "Saving..." : "Confirm & Save Result"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

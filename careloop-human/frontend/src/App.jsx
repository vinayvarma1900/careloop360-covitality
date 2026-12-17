
import { useCallback, useEffect, useState } from "react";
import "./App.css";
import HealthAssistant from "./HealthAssistant.jsx";

const API_URL = "http://127.0.0.1:8000";

const emptyForm = {
  full_name: "",
  email: "",
  password: "",
  specialization: "",
  qualification: "",
  hospital_name: "",
  clinic_address: "",
  location_name: "",
  latitude: "",
  longitude: "",
  experience_years: "",
  phone: "",
};

const emptyMedication = {
  medicine_name: "",
  dosage: "",
  frequency: "",
  instructions: "",
  start_date: "",
  end_date: "",
};

const emptyConsultation = {
  diagnosis: "",
  consultation_notes: "",
  treatment_plan: "",
};

const emptyCarePlanAction = {
  action_type: "medication",
  title: "",
  instructions: "",
  due_date: "",
};

const createEmptyCarePlan = () => ({
  title: "Post-Consultation Care Plan",
  summary: "",
  actions: [{ ...emptyCarePlanAction }],
});

const emptyGapReport = {
  barrier: "cost",
  patient_notes: "",
};

function App() {
  const [doctorActiveSection, setDoctorActiveSection] = useState("doctor-overview");
  const [adminActiveSection, setAdminActiveSection] = useState("admin-overview");

  const [role, setRole] = useState("patient");
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState(emptyForm);
  const [otpStep, setOtpStep] = useState(false);
const [otp, setOtp] = useState("");
const [verificationToken, setVerificationToken] = useState("");
const [otpExpiresAt, setOtpExpiresAt] = useState(null);
const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);

useEffect(() => {
  if (!otpStep || !otpExpiresAt) return;

  const updateTimer = () => {
    const remaining = Math.max(
      0,
      Math.ceil((otpExpiresAt - Date.now()) / 1000)
    );
    setOtpSecondsLeft(remaining);
  };

  updateTimer();

  const timer = setInterval(updateTimer, 1000);

  return () => clearInterval(timer);
}, [otpStep, otpExpiresAt]);
const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
const [resetStep, setResetStep] = useState("request");
const [resetOtp, setResetOtp] = useState("");
const [resetVerificationToken, setResetVerificationToken] = useState("");
const [resetNewPassword, setResetNewPassword] = useState("");
const [resetConfirmPassword, setResetConfirmPassword] = useState("");

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);

  const [handoffPending, setHandoffPending] = useState(
    () => new URLSearchParams(window.location.search).get("handoff") === "1"
  );

  useEffect(() => {
    const portalOrigin = "http://localhost:3000";
    if (new URLSearchParams(window.location.search).get("handoff") !== "1") return;
    const opener = window.opener;
    const controller = new AbortController();
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(32)),
      byte => byte.toString(16).padStart(2, "0")).join("");
    let accepted = false;
    let finished = false;
    let timeout;
    let readyTimer;

    function cleanup() {
      clearTimeout(timeout);
      clearTimeout(readyTimer);
      window.removeEventListener("message", receive);
      controller.abort();
    }

    function finish(success, message = "") {
      if (finished) return;
      finished = true;
      if (opener) opener.postMessage({
        type: success ? "CARELOOP_COMPLETE" : "CARELOOP_ERROR", nonce
      }, portalOrigin);
      cleanup();
      window.history.replaceState(null, "", window.location.pathname);
      window.opener = null;
      setMessage(message);
      setHandoffPending(false);
    }

    async function receive(event) {
      if (finished || accepted || event.origin !== portalOrigin ||
          event.source !== opener || event.data?.type !== "CARELOOP_HANDOFF" ||
          event.data.nonce !== nonce || typeof event.data.code !== "string" ||
          !/^[A-Za-z0-9_-]{43}$/.test(event.data.code)) return;
      accepted = true;
      try {
        const response = await fetch(`${API_URL}/auth/handoff/redeem`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: event.data.code }),
          cache: "no-store",
          signal: controller.signal
        });
        if (!response.ok) throw new Error("Session expired or invalid.");
        const data = await response.json();
        if (typeof data.access_token !== "string" || !data.access_token ||
            data.role !== "patient") throw new Error("Invalid patient session.");
        if (finished || controller.signal.aborted) return;
        setRole("patient");
        setMode("login");
        setUser({ role: "patient", token: data.access_token,
          name: data.full_name || "Patient" });
        finish(true);
      } catch (error) {
        if (!controller.signal.aborted) finish(false, error.message);
      }
    }

    window.addEventListener("message", receive);
    timeout = setTimeout(() => finish(false, "Workspace connection timed out."), 30000);
    readyTimer = setTimeout(() => {
      if (!opener) {
        finish(false, "Please open this workspace from the CareLoop portal.");
        return;
      }
      opener.postMessage({ type: "CARELOOP_READY", nonce }, portalOrigin);
    }, 0);
    return cleanup;
  }, []);

  

  const [doctors, setDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [doctorError, setDoctorError] = useState("");

  const [patientProfile, setPatientProfile] = useState(null);
  const [nearbyDoctors, setNearbyDoctors] = useState([]);
const [nearbyDoctorsLoading, setNearbyDoctorsLoading] = useState(false);
const [nearbyDoctorsError, setNearbyDoctorsError] = useState(""); 
const [nearbyServices, setNearbyServices] = useState([]);
const [nearbyServicesCategory, setNearbyServicesCategory] = useState("hospitals");
const [nearbyServicesLoading, setNearbyServicesLoading] = useState(false);
const [nearbyServicesError, setNearbyServicesError] = useState("");

    // FIRST-TIME PATIENT ONBOARDING
  const [onboardingStep, setOnboardingStep] = useState("language");
  const [onboardingLanguage, setOnboardingLanguage] = useState("English");
  const [onboardingLocationType, setOnboardingLocationType] = useState("manual");
  const [onboardingLocationName, setOnboardingLocationName] = useState("");
  const [onboardingCoordinates, setOnboardingCoordinates] = useState(null);
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [locationSearchLoading, setLocationSearchLoading] = useState(false);
  const [locationSuggestionSelected, setLocationSuggestionSelected] = useState(false);
  const [doctorLocationSuggestions, setDoctorLocationSuggestions] = useState([]);
  const [doctorLocationLoading, setDoctorLocationLoading] = useState(false);
  const [doctorLocationSelected, setDoctorLocationSelected] = useState(false);
  const [onboardingSaving, setOnboardingSaving] = useState(false);
  const [showLocationMenu, setShowLocationMenu] = useState(false);
  const [locationEditMode, setLocationEditMode] = useState(false);
  const [onboardingError, setOnboardingError] = useState("");
  const [medications, setMedications] = useState([]);
  const [medicationDoseHistory, setMedicationDoseHistory] = useState({});
  const [medicationDoseLoading, setMedicationDoseLoading] = useState({});
  const [medicationDoseMessages, setMedicationDoseMessages] = useState({});
  const [consultations, setConsultations] = useState([]);
  const [medicalRecords, setMedicalRecords] = useState([]);
 
  const [medicalRecordMessage, setMedicalRecordMessage] = useState("");
  const [medicalRecordUploading, setMedicalRecordUploading] = useState(false);
  const [patientAppointments, setPatientAppointments] = useState([]);
  const [patientVideoSessions, setPatientVideoSessions] = useState({});
  const [patientVideoLoading, setPatientVideoLoading] = useState({});
  const [patientVideoError, setPatientVideoError] = useState({});
  const [availableDoctors, setAvailableDoctors] = useState([]);
  const [doctorAvailability, setDoctorAvailability] = useState([]);
  const [selectedAppointmentDate, setSelectedAppointmentDate] = useState("");
  const [selectedAppointmentTime, setSelectedAppointmentTime] = useState("");
  const [appointmentBooking, setAppointmentBooking] = useState(false);
  const [appointmentUpdating, setAppointmentUpdating] = useState(null);
  const [appointmentActionMessage, setAppointmentActionMessage] = useState("");
  const [appointmentMessage, setAppointmentMessage] = useState("");
  const [appointmentForm, setAppointmentForm] = useState({
  doctor_id: "",
  appointment_datetime: "",
  reason: "",
});
  const [patientCarePlans, setPatientCarePlans] = useState([]);
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientError, setPatientError] = useState("");
  const [patientActiveSection, setPatientActiveSection] = useState("overview");
  const [patientNotifications, setPatientNotifications] = useState([]);
  const [doctorNotifications, setDoctorNotifications] = useState([]);
  const [patientNotificationsLoading, setPatientNotificationsLoading] = useState(false);
  const [doctorNotificationsLoading, setDoctorNotificationsLoading] = useState(false);

  const [medicationForm, setMedicationForm] = useState(emptyMedication);
  const [medicationSubmitting, setMedicationSubmitting] = useState(false);
  const [medicationMessage, setMedicationMessage] = useState("");

  const [gapReports, setGapReports] = useState({});
  const [gapSubmitting, setGapSubmitting] = useState(null);
  const [careActionUpdating, setCareActionUpdating] = useState(null);
  const [carePlanMessage, setCarePlanMessage] = useState("");

  const [doctorAppointments, setDoctorAppointments] = useState([]);
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [profileLocationSuggestions, setProfileLocationSuggestions] = useState([]);
  const [profileLocationLoading, setProfileLocationLoading] = useState(false);
  const [profileLocationSelected, setProfileLocationSelected] = useState(true);
  const [doctorLocationSaving, setDoctorLocationSaving] = useState(false);
  const [doctorLocationMessage, setDoctorLocationMessage] = useState("");
  const [doctorPatientSearch, setDoctorPatientSearch] = useState("");
  const [selectedDoctorPatientId, setSelectedDoctorPatientId] = useState(null);
  const [doctorVideoSessions, setDoctorVideoSessions] = useState({});
  const [doctorVideoLoading, setDoctorVideoLoading] = useState({});
  const [doctorVideoError, setDoctorVideoError] = useState({});
  const [doctorPatientRecords, setDoctorPatientRecords] = useState({});
  const [doctorRecordsLoading, setDoctorRecordsLoading] = useState({});
  const [doctorRecordsError, setDoctorRecordsError] = useState({});
  const [doctorCareGaps, setDoctorCareGaps] = useState([]);
  const [doctorSchedules, setDoctorSchedules] = useState([]);
  const [doctorCareManagement, setDoctorCareManagement] = useState([]);
  const [doctorCareManagementLoading, setDoctorCareManagementLoading] = useState(false);
  const [doctorCareManagementSearch, setDoctorCareManagementSearch] = useState("");
  const [showDoctorCareManagementHistory, setShowDoctorCareManagementHistory] = useState(false);
  
  


 const [availabilityForm, setAvailabilityForm] = useState({
  day_of_week: "0",
  start_time: "09:00",
  end_time: "17:00",
  slot_duration_minutes: "30",
});

  const [availabilitySubmitting, setAvailabilitySubmitting] = useState(false);
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorMessage, setDoctorMessage] = useState("");
  const [consultationForms, setConsultationForms] = useState({});
  const [consultationSubmitting, setConsultationSubmitting] = useState(null);
  const [carePlanForms, setCarePlanForms] = useState({});
  const [carePlanSubmitting, setCarePlanSubmitting] = useState(null);
  const [createdCarePlanAppointments, setCreatedCarePlanAppointments] = useState([]);
  const [resolvingGap, setResolvingGap] = useState(null);
  const [doctorGapResponses, setDoctorGapResponses] = useState({});

  const groupedDoctorAppointments = Object.values(
    doctorAppointments.reduce((groups, appointment) => {
      const patientId = String(appointment.patient_id);

      if (!groups[patientId]) {
        groups[patientId] = {
          patient_id: appointment.patient_id,
          patient_name: appointment.patient_name || "Unknown Patient",
          appointments: [],
        };
      }

      groups[patientId].appointments.push(appointment);

      return groups;
    }, {})
  ).sort((a, b) => Number(a.patient_id) - Number(b.patient_id));

  const filteredDoctorPatients = groupedDoctorAppointments.filter(
    (patient) => {
      const search = doctorPatientSearch.trim().toLowerCase();

      return (
        !search ||
        String(patient.patient_id).includes(search) ||
        patient.patient_name.toLowerCase().includes(search)
      );
    }
  );


  async function startPatientVideoSession(appointmentId) {
  if (!user?.token) return;

  setPatientVideoLoading((previous) => ({
    ...previous,
    [appointmentId]: true,
  }));

  setPatientVideoError((previous) => ({
    ...previous,
    [appointmentId]: "",
  }));

  try {
    const response = await fetch(
      `${API_URL}/appointments/${appointmentId}/video-session`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to start video consultation."
      );
    }

    setPatientVideoSessions((previous) => ({
      ...previous,
      [appointmentId]: data,
    }));
  } catch (error) {
    setPatientVideoError((previous) => ({
      ...previous,
      [appointmentId]:
        error.message || "Unable to start video consultation.",
    }));
  } finally {
    setPatientVideoLoading((previous) => ({
      ...previous,
      [appointmentId]: false,
    }));
  }
}
async function joinPatientVideoSession(appointmentId) {
  if (!user?.token) return;

  setPatientVideoLoading((previous) => ({
    ...previous,
    [appointmentId]: true,
  }));

  setPatientVideoError((previous) => ({
    ...previous,
    [appointmentId]: "",
  }));

  try {
    const response = await fetch(
      `${API_URL}/appointments/${appointmentId}/video-session/join`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to join video consultation."
      );
    }

    setPatientVideoSessions((previous) => ({
      ...previous,
      [appointmentId]: data,
    }));
  } catch (error) {
    setPatientVideoError((previous) => ({
      ...previous,
      [appointmentId]:
        error.message || "Unable to join video consultation.",
    }));
  } finally {
    setPatientVideoLoading((previous) => ({
      ...previous,
      [appointmentId]: false,
    }));
  }
}
async function endPatientVideoSession(appointmentId) {
  if (!user?.token) return;

  setPatientVideoLoading((previous) => ({
    ...previous,
    [appointmentId]: true,
  }));

  setPatientVideoError((previous) => ({
    ...previous,
    [appointmentId]: "",
  }));

  try {
    const response = await fetch(
      `${API_URL}/appointments/${appointmentId}/video-session/end`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to end video consultation."
      );
    }

    setPatientVideoSessions((previous) => ({
      ...previous,
      [appointmentId]: data,
    }));
  } catch (error) {
    setPatientVideoError((previous) => ({
      ...previous,
      [appointmentId]:
        error.message || "Unable to end video consultation.",
    }));
  } finally {
    setPatientVideoLoading((previous) => ({
      ...previous,
      [appointmentId]: false,
    }));
  }
}
  function generateAvailableSlots(availability, selectedDate) {
  if (!availability || !selectedDate) return [];

  const date = new Date(`${selectedDate}T00:00:00`);
  const dayOfWeek = (date.getDay() + 6) % 7;

  const slots = [];

  availability
    .filter((item) => item.day_of_week === dayOfWeek)
    .forEach((item) => {
      const [startHour, startMinute] = item.start_time.split(":").map(Number);
      const [endHour, endMinute] = item.end_time.split(":").map(Number);

      let currentMinutes = startHour * 60 + startMinute;
      const endMinutes = endHour * 60 + endMinute;

      while (currentMinutes + item.slot_duration_minutes <= endMinutes) {
        const hours = String(Math.floor(currentMinutes / 60)).padStart(2, "0");
        const minutes = String(currentMinutes % 60).padStart(2, "0");

        slots.push(`${hours}:${minutes}`);

        currentMinutes += item.slot_duration_minutes;
      }
    });

  return slots;
}
  
  function updateField(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value,
    });
  }

  function selectRole(newRole) {
    setRole(newRole);
    setMode("login");
    setMessage("");
    setUser(null);
  }

  
     async function handleResendOTP() {
  setMessage("");
  setLoading(true);

  try {
    const purpose =
      role === "doctor"
        ? "doctor_registration"
        : "patient_registration";

    const response = await fetch(`${API_URL}/auth/otp/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.email,
        purpose,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to resend OTP.");
    }

    setOtp("");
    setVerificationToken("");
    setOtpExpiresAt(Date.now() + 10 * 60 * 1000);
    setMessage(data.message || "A new OTP has been sent to your email.");
  } catch (error) {
    setMessage(error.message || "Unable to resend OTP.");
  } finally {
    setLoading(false);
  }
}
async function handleSubmit(event) {
  event.preventDefault();
  setMessage("");
  setLoading(true);

  try {
    // STEP 1: Request OTP during registration
    if (mode === "register" && !otpStep) {
      const purpose =
        role === "doctor"
          ? "doctor_registration"
          : "patient_registration";

      const response = await fetch(`${API_URL}/auth/otp/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          purpose,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to send OTP.");
      }

      setOtpStep(true);
setOtpExpiresAt(Date.now() + 10 * 60 * 1000);
setMessage(data.message || "OTP sent to your email.");
return;
    }

    let endpoint = "";
    let payload = {};

        // STEP 2: Verify OTP and register
    if (mode === "register") {
      let activeVerificationToken = verificationToken;

      // Verify OTP only if we don't already have a token
      if (!activeVerificationToken) {
        const purpose =
          role === "doctor"
            ? "doctor_registration"
            : "patient_registration";

        const verifyResponse = await fetch(
          `${API_URL}/auth/otp/verify`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: form.email,
              purpose,
              otp,
            }),
          }
        );

        const verifyData = await verifyResponse.json();

        if (!verifyResponse.ok) {
          throw new Error(
            verifyData.detail || "OTP verification failed."
          );
        }

        activeVerificationToken = verifyData.verification_token;
        setVerificationToken(activeVerificationToken);
      }

      if (role === "patient") {
        endpoint = "/register";
        payload = {
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          verification_token: activeVerificationToken,
        };
      } else {
        endpoint = "/doctors/register";
        payload = {
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          specialization: form.specialization,
          qualification: form.qualification,
          hospital_name: form.hospital_name,
          clinic_address: form.clinic_address,
location_name: form.location_name,
latitude: form.latitude ? Number(form.latitude) : null,
longitude: form.longitude ? Number(form.longitude) : null,
          experience_years: Number(form.experience_years),
          phone: form.phone,
          verification_token: activeVerificationToken,
        };
      }
    } else if (role === "patient") {
      endpoint = "/login";
      payload = {
        email: form.email,
        password: form.password,
      };
    } else if (role === "doctor") {
      endpoint = "/doctors/login";
      payload = {
        email: form.email,
        password: form.password,
      };
    } else {
      endpoint = "/admin/login";
      payload = {
        email: form.email,
        password: form.password,
      };
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
  typeof data.detail === "string"
    ? data.detail
    : Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg || JSON.stringify(item)).join(", ")
      : data.detail
        ? JSON.stringify(data.detail)
        : "Something went wrong."
);
    }

    if (mode === "register") {
      setMessage(
        role === "doctor"
          ? "Registration successful! Your account is awaiting admin approval."
          : "Registration successful! You can now log in."
      );

      setMode("login");
      setOtpStep(false);
      setOtp("");
      setVerificationToken("");
    } else if (data.access_token) {
      setUser({
        role,
        token: data.access_token,
        name: data.full_name || role,
        verificationStatus: data.verification_status,
      });
      setMessage("");
    } else {
      setMessage("The server response did not contain an access token.");
    }
  } catch (error) {
    setMessage(error.message || "Unable to connect to the server.");
  } finally {
    setLoading(false);
  }
}


async function handleForgotPasswordSubmit(event) {
  event.preventDefault();
  setMessage("");
  setLoading(true);

  const purpose =
    role === "doctor"
      ? "doctor_password_reset"
      : "patient_password_reset";

  try {
    if (resetStep === "request") {
      const response = await fetch(`${API_URL}/auth/otp/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          purpose,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to request password reset OTP.");
      }

      setResetStep("verify");
      setMessage(data.message || "If the account exists, a verification code has been sent.");
    } else if (resetStep === "verify") {
      const response = await fetch(`${API_URL}/auth/otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          purpose,
          otp: resetOtp,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "OTP verification failed.");
      }

      setResetVerificationToken(data.verification_token);
      setResetStep("password");
      setMessage("Email verified. Enter your new password.");
    } else if (resetStep === "password") {
      if (resetNewPassword.length < 8) {
        throw new Error("Password must contain at least 8 characters.");
      }

      if (resetNewPassword !== resetConfirmPassword) {
        throw new Error("The passwords do not match.");
      }

      const response = await fetch(`${API_URL}/auth/password-reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          purpose,
          verification_token: resetVerificationToken,
          new_password: resetNewPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to reset password.");
      }

      setForgotPasswordMode(false);
      setResetStep("request");
      setResetOtp("");
      setResetVerificationToken("");
      setResetNewPassword("");
      setResetConfirmPassword("");
      setForm((previous) => ({
        ...previous,
        password: "",
      }));
      setMode("login");
      setMessage(data.message || "Password reset successful. Please log in with your new password.");
    }
  } catch (error) {
    setMessage(error.message || "Unable to connect to the server.");
  } finally {
    setLoading(false);
  }
}

 


const loadNearbyDoctors = useCallback(async () => {
  if (!user?.token) return;

  setNearbyDoctorsLoading(true);
  setNearbyDoctorsError("");

  try {
    const response = await fetch(
      `${API_URL}/patients/me/nearby-doctors?radius_km=25`,
      {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : "Unable to load nearby doctors."
      );
    }

    setNearbyDoctors(data.doctors || []);
  } catch (error) {
    setNearbyDoctorsError(
      error.message || "Unable to load nearby doctors."
    );
  } finally {
    setNearbyDoctorsLoading(false);
  }
}, [user?.token]);
const loadNearbyServices = useCallback(async () => {
  if (!user?.token) return;

  setNearbyServicesLoading(true);
  setNearbyServicesError("");

  try {
    const response = await fetch(
      `${API_URL}/patients/me/nearby-services?category=${encodeURIComponent(nearbyServicesCategory)}`,
      {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : "Unable to load nearby healthcare services."
      );
    }

    setNearbyServices(data.results || []);
  } catch (error) {
    setNearbyServices([]);
    setNearbyServicesError(
      error.message || "Unable to load nearby healthcare services."
    );
  } finally {
    setNearbyServicesLoading(false);
  }
}, [user?.token, nearbyServicesCategory]);
useEffect(() => {
  if (user?.role === "patient" && user?.token) {
    loadNearbyServices();
  }
}, [user?.role, user?.token, loadNearbyServices]);

const loadPatientDashboard = useCallback(async () => {
  if (!user?.token) return;

  setPatientLoading(true);
  setPatientError("");

  try {
    const headers = {
      Authorization: `Bearer ${user.token}`,
    };

    const [
      profileResponse,
      medicationResponse,
      consultationResponse,
      carePlanResponse,
      appointmentsResponse,
      availableDoctorsResponse,
          medicalRecordsResponse,
      notificationsResponse,
    ] = await Promise.all([
      fetch(`${API_URL}/patients/me`, { headers }),
      fetch(`${API_URL}/medications`, { headers }),
      fetch(`${API_URL}/consultations/mine`, { headers }),
      fetch(`${API_URL}/care-plans/mine`, { headers }),
      fetch(`${API_URL}/appointments/mine`, { headers }),
      fetch(`${API_URL}/doctors`),
      fetch(`${API_URL}/medical-records/mine`, { headers }),
      fetch(`${API_URL}/patients/me/notifications`, { headers }),
    ]);

    const [
      profileData,
      medicationData,
      consultationData,
      carePlanData,
      appointmentsData,
      availableDoctorsData,
            medicalRecordsData,
      notificationsData,
       ] = await Promise.all([
      profileResponse.json(),
      medicationResponse.json(),
      consultationResponse.json(),
      carePlanResponse.json(),
      appointmentsResponse.json(),
      availableDoctorsResponse.json(),
      medicalRecordsResponse.json(),
      notificationsResponse.json(),
    ]);

    if (!profileResponse.ok) {
      throw new Error(profileData.detail || "Unable to load patient profile.");
    }

    if (!medicationResponse.ok) {
      throw new Error(medicationData.detail || "Unable to load medications.");
    }

    if (!consultationResponse.ok) {
      throw new Error(consultationData.detail || "Unable to load consultations.");
    }

    if (!carePlanResponse.ok) {
      throw new Error(carePlanData.detail || "Unable to load care plans.");
    }

    if (!appointmentsResponse.ok) {
      throw new Error(appointmentsData.detail || "Unable to load appointments.");
    }

    if (!availableDoctorsResponse.ok) {
      throw new Error(availableDoctorsData.detail || "Unable to load approved doctors.");
    }

    if (!medicalRecordsResponse.ok) {
      throw new Error(medicalRecordsData.detail || "Unable to load medical records.");
    }

    setPatientProfile(profileData);

if (profileData.preferred_language) {
  setOnboardingLanguage(profileData.preferred_language);
}

if (profileData.location_type) {
  setOnboardingLocationType(profileData.location_type);
}

if (profileData.location_name) {
  setOnboardingLocationName(profileData.location_name);
}

if (
  profileData.latitude !== null &&
  profileData.latitude !== undefined &&
  profileData.longitude !== null &&
  profileData.longitude !== undefined
) {
  setOnboardingCoordinates({
    latitude: profileData.latitude,
    longitude: profileData.longitude,
  });
}
    setMedications(Array.isArray(medicationData) ? medicationData : []);
    setConsultations(Array.isArray(consultationData) ? consultationData : []);
    setPatientCarePlans(Array.isArray(carePlanData) ? carePlanData : []);

    setPatientAppointments(
      Array.isArray(appointmentsData) ? appointmentsData : []
    );

    setAvailableDoctors(
      Array.isArray(availableDoctorsData) ? availableDoctorsData : []
    );

    setMedicalRecords(
      Array.isArray(medicalRecordsData) ? medicalRecordsData : []
    );
        setPatientNotifications(
      Array.isArray(notificationsData) ? notificationsData : []
    );
    loadNearbyDoctors();
  } catch (error) {
    setPatientError(
      error.message || "Unable to load patient dashboard."
    );
  } finally {
    setPatientLoading(false);
  }
}, [user, loadNearbyDoctors]);
const handleUseCurrentLocation = () => {
  setOnboardingError("");

  if (!navigator.geolocation) {
    setOnboardingError(
      "Your browser does not support location access. Please enter your city or PIN code."
    );
    return;
  }

  setOnboardingSaving(true);

  navigator.geolocation.getCurrentPosition(
    (position) => {
      setOnboardingCoordinates({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      setOnboardingLocationType("current");
      setOnboardingLocationName("Current location");
      setOnboardingError("");
      setOnboardingSaving(false);
    },
    () => {
      setOnboardingError(
        "Location access was denied. Please enter your city or PIN code manually."
      );
      setOnboardingLocationType("manual");
      setOnboardingSaving(false);
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    }
  );
};
const savePatientOnboarding = async () => {
  if (!user?.token) return;

  if (!onboardingLocationName.trim()) {
    setOnboardingError("Please enter your city or PIN code.");
    return;
  }

  if (
    onboardingLocationType === "current" &&
    !onboardingCoordinates
  ) {
    setOnboardingError("Please allow location access first.");
    return;
  }

  setOnboardingSaving(true);
  setOnboardingError("");

  try {
    const response = await fetch(
      `${API_URL}/patients/me/onboarding`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          preferred_language: onboardingLanguage,
          location_type: onboardingLocationType,
          location_name: onboardingLocationName.trim(),
          latitude: onboardingCoordinates?.latitude ?? null,
          longitude: onboardingCoordinates?.longitude ?? null,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to save your preferences."
      );
    }

    setPatientProfile(data);
    setOnboardingError("");
  } catch (error) {
    setOnboardingError(
      error.message || "Unable to save your preferences."
    );
  } finally {
    setOnboardingSaving(false);
  }
};
const savePatientLocation = async () => {
  if (!user?.token) return;

  if (!onboardingLocationName.trim()) {
    setOnboardingError("Please enter your city, area or PIN code.");
    return;
  }

  if (
    onboardingLocationType === "current" &&
    !onboardingCoordinates
  ) {
    setOnboardingError("Please allow location access first.");
    return;
  }

  setOnboardingSaving(true);
  setOnboardingError("");

  try {
    const response = await fetch(
      `${API_URL}/patients/me/onboarding`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          preferred_language:
            patientProfile?.preferred_language || onboardingLanguage,
          location_type: onboardingLocationType,
          location_name: onboardingLocationName.trim(),
          latitude: onboardingCoordinates?.latitude ?? null,
          longitude: onboardingCoordinates?.longitude ?? null,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : "Unable to update your location."
      );
    }

    setPatientProfile(data);
    setShowLocationMenu(false);
    setLocationEditMode(false);
    setOnboardingError("");
  } catch (error) {
    setOnboardingError(
      error.message || "Unable to update your location."
    );
  } finally {
    setOnboardingSaving(false);
  }
};

useEffect(() => {
  const searchText = onboardingLocationName.trim();
    if (locationSuggestionSelected) {
    setLocationSuggestions([]);
    return;
  }

  const isPinCode = /^\d{6}$/.test(searchText);

  if (
    !locationEditMode ||
    (!isPinCode && searchText.length < 3)
  ) {
    setLocationSuggestions([]);
    return;
  }

  let cancelled = false;

  const searchTimer = setTimeout(async () => {
    try {
      setLocationSearchLoading(true);

      const response = await fetch(
        `${API_URL}/locations/search?q=${encodeURIComponent(searchText)}`
      );

      if (!response.ok) {
        throw new Error("Location search failed.");
      }

      const data = await response.json();

      if (!cancelled) {
        setLocationSuggestions(data);
      }
    } catch (error) {
      if (!cancelled) {
        setLocationSuggestions([]);
      }
    } finally {
      if (!cancelled) {
        setLocationSearchLoading(false);
      }
    }
  }, 500);

  return () => {
    cancelled = true;
    clearTimeout(searchTimer);
  };
}, [onboardingLocationName, locationEditMode, locationSuggestionSelected]);

useEffect(() => {
  const searchText = form.location_name.trim();

  if (
    role !== "doctor" ||
    mode !== "register" ||
    forgotPasswordMode ||
    doctorLocationSelected ||
    (searchText.length < 3 && !/^\d{6}$/.test(searchText))
  ) {
    setDoctorLocationSuggestions([]);
    return;
  }

  let cancelled = false;

  const searchTimer = setTimeout(async () => {
    try {
      setDoctorLocationLoading(true);

      const response = await fetch(
        `${API_URL}/locations/search?q=${encodeURIComponent(searchText)}`
      );

      if (!response.ok) {
        throw new Error("Location search failed.");
      }

      const data = await response.json();

      if (!cancelled) {
        setDoctorLocationSuggestions(data);
      }
    } catch (error) {
      if (!cancelled) {
        setDoctorLocationSuggestions([]);
      }
    } finally {
      if (!cancelled) {
        setDoctorLocationLoading(false);
      }
    }
  }, 500);

  return () => {
    cancelled = true;
    clearTimeout(searchTimer);
  };
}, [
  form.location_name,
  role,
  mode,
  forgotPasswordMode,
  doctorLocationSelected,
]);
useEffect(() => {
  const searchText = doctorProfile?.location_name?.trim() || "";

  if (
    !doctorProfile ||
    profileLocationSelected ||
    (searchText.length < 3 && !/^\d{6}$/.test(searchText))
  ) {
    setProfileLocationSuggestions([]);
    return;
  }

  let cancelled = false;

  const searchTimer = setTimeout(async () => {
    try {
      setProfileLocationLoading(true);

      const response = await fetch(
        `${API_URL}/locations/search?q=${encodeURIComponent(searchText)}`
      );

      if (!response.ok) {
        throw new Error("Location search failed.");
      }

      const data = await response.json();

      if (!cancelled) {
        setProfileLocationSuggestions(data);
      }
    } catch {
      if (!cancelled) {
        setProfileLocationSuggestions([]);
      }
    } finally {
      if (!cancelled) {
        setProfileLocationLoading(false);
      }
    }
  }, 500);

  return () => {
    cancelled = true;
    clearTimeout(searchTimer);
  };
}, [doctorProfile?.location_name, profileLocationSelected]);
const loadDoctors = useCallback(async () => {

  if (!user?.token) return;

  setDoctorsLoading(true);
  setDoctorError("");

  try {
    const response = await fetch(`${API_URL}/admin/doctors`, {
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to load doctors.");
    }

    setDoctors(Array.isArray(data) ? data : []);
  } catch (error) {
    setDoctorError(error.message || "Unable to load doctors.");
  } finally {
    setDoctorsLoading(false);
  }
}, [user?.token]);

async function updateDoctorStatus(doctorId, status) {
  setDoctorError("");

  try {
    const response = await fetch(
      `${API_URL}/admin/doctors/${doctorId}/verification`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          verification_status: status,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to update doctor status.");
    }

    await loadDoctors();
  } catch (error) {
    setDoctorError(error.message || "Unable to update doctor status.");
  }
}


async function recordMedicationDose(medicationId, doseStatus) {

  setMedicationDoseLoading((previous) => ({
    ...previous,
    [medicationId]: true,
  }));

  setMedicationDoseMessages((previous) => ({
    ...previous,
    [medicationId]: "",
  }));

  try {
    const response = await fetch(
      `${API_URL}/medications/${medicationId}/doses`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: doseStatus,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to record medication dose.");
    }

    setMedicationDoseMessages((previous) => ({
      ...previous,
      [medicationId]: `Dose marked as ${doseStatus}.`,
    }));

    await loadMedicationDoseHistory(medicationId);
  } catch (error) {
    setMedicationDoseMessages((previous) => ({
      ...previous,
      [medicationId]: error.message || "Unable to record medication dose.",
    }));
  } finally {
    setMedicationDoseLoading((previous) => ({
      ...previous,
      [medicationId]: false,
    }));
  }
}
async function loadMedicationDoseHistory(medicationId) {
  if (!user?.token) return;

  setMedicationDoseLoading((previous) => ({
    ...previous,
    [medicationId]: true,
  }));

  setMedicationDoseMessages((previous) => ({
    ...previous,
    [medicationId]: "",
  }));

  try {
    const response = await fetch(
      `${API_URL}/medications/${medicationId}/doses`,
      {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to load dose history.");
    }

    setMedicationDoseHistory((previous) => ({
      ...previous,
      [medicationId]: Array.isArray(data) ? data : [],
    }));
  } catch (error) {
    setMedicationDoseMessages((previous) => ({
      ...previous,
      [medicationId]: error.message || "Unable to load dose history.",
    }));
  } finally {
    setMedicationDoseLoading((previous) => ({
      ...previous,
      [medicationId]: false,
    }));
  }
}

async function uploadMedicalRecord(event) {
  event.preventDefault();

  if (!user?.token) return;

  // Keep the form reference before the asynchronous request.
  const formElement = event.currentTarget;

  setMedicalRecordUploading(true);
  setMedicalRecordMessage("");

  try {
    const formData = new FormData(formElement);

    const response = await fetch(
      `${API_URL}/medical-records/upload`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
        body: formData,
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to upload medical record."
      );
    }

    formElement.reset();

    setMedicalRecordMessage(
      "Medical record uploaded successfully."
    );

    await loadPatientDashboard();

  } catch (error) {
    setMedicalRecordMessage(
      error.message || "Unable to upload medical record."
    );
  } finally {
    setMedicalRecordUploading(false);
  }
}


async function downloadMedicalRecord(recordId, filename) {
  if (!user?.token) return;

  setMedicalRecordMessage("");

  try {
    const response = await fetch(
      `${API_URL}/medical-records/${recordId}/download`,
      {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    if (!response.ok) {
      const data = await response.json();
      throw new Error(
        data.detail || "Unable to download medical record."
      );
    }

    const fileBlob = await response.blob();
    const fileUrl = window.URL.createObjectURL(fileBlob);

    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = filename || "medical-record";
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.URL.revokeObjectURL(fileUrl);

  } catch (error) {
    setMedicalRecordMessage(
      error.message || "Unable to download medical record."
    );
  }
}

async function loadDoctorAvailability(doctorId) {
  if (!doctorId) {
    setDoctorAvailability([]);
    return;
  }

  try {
    const response = await fetch(
      `${API_URL}/doctors/${doctorId}/availability`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to load doctor availability."
      );
    }

    setDoctorAvailability(Array.isArray(data) ? data : []);
  } catch (error) {
    setDoctorAvailability([]);
    setAppointmentMessage(error.message);
  }
}



async function bookAppointment(event) {
  event.preventDefault();

  if (
    !appointmentForm.doctor_id ||
    !appointmentForm.appointment_datetime ||
    appointmentForm.reason.trim().length < 5
  ) {
    setAppointmentMessage(
      "Please select a doctor, date and time, and enter a reason of at least 5 characters."
    );
    return;
  }

  setAppointmentBooking(true);
  setAppointmentMessage("");

  try {
    const appointmentDate = new Date(
      appointmentForm.appointment_datetime
    );
    console.log("Appointment debug:", {
  selectedValue: appointmentForm.appointment_datetime,
  browserLocalTime: appointmentDate.toString(),
  sentToBackend: appointmentDate.toISOString(),
  currentBrowserTime: new Date().toString(),
});

    if (Number.isNaN(appointmentDate.getTime())) {
      throw new Error("Please select a valid appointment date and time.");
    }

    const response = await fetch(`${API_URL}/appointments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${user.token}`,
      },
      body: JSON.stringify({
        doctor_id: Number(appointmentForm.doctor_id),
        appointment_datetime: appointmentDate.toISOString(),
        reason: appointmentForm.reason.trim(),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to book appointment."
      );
    }

    setAppointmentMessage(
      "Appointment request submitted successfully!"
    );

    setAppointmentForm({
      doctor_id: "",
      appointment_datetime: "",
      reason: "",
    });

    setDoctorAvailability([]);

    await loadPatientDashboard();
  } catch (error) {
    setAppointmentMessage(
      error.message || "Unable to book appointment."
    );
  } finally {
    setAppointmentBooking(false);
  }
}

function handleAppointmentDoctorChange(event) {
  const doctorId = event.target.value;

  setAppointmentForm((previous) => ({
    ...previous,
    doctor_id: doctorId,
    appointment_datetime: "",
  }));

  setSelectedAppointmentDate("");
  setSelectedAppointmentTime("");
  setAppointmentMessage("");

  loadDoctorAvailability(doctorId);
}

function handleAppointmentDateChange(event) {
  const date = event.target.value;

  setSelectedAppointmentDate(date);
  setSelectedAppointmentTime("");

  setAppointmentForm((previous) => ({
    ...previous,
    appointment_datetime: "",
  }));

  setAppointmentMessage("");
}

function handleAppointmentTimeChange(event) {
  const time = event.target.value;

  setSelectedAppointmentTime(time);

  setAppointmentForm((previous) => ({
    ...previous,
    appointment_datetime: `${selectedAppointmentDate}T${time}`,
  }));

  setAppointmentMessage("");
}

async function cancelAppointment(appointmentId) {
  setAppointmentUpdating(appointmentId);
  setAppointmentActionMessage("");

  try {
    const response = await fetch(
      `${API_URL}/appointments/${appointmentId}/cancel`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to cancel appointment."
      );
    }

    setAppointmentActionMessage(
      `Appointment #${appointmentId} cancelled successfully.`
    );

    await loadPatientDashboard();
  } catch (error) {
    setAppointmentActionMessage(
      error.message || "Unable to cancel appointment."
    );
   } finally {
    setAppointmentUpdating(null);
  }
}

async function markPatientNotificationRead(notificationId) {
  try {
    const response = await fetch(
      `${API_URL}/patients/me/notifications/${notificationId}/read`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to mark notification as read."
      );
    }

    setPatientNotifications((previous) =>
      previous.map((notification) =>
        notification.id === notificationId
          ? { ...notification, is_read: true }
          : notification
      )
    );
  } catch (error) {
    setPatientError(
      error.message || "Unable to update notification."
    );
  }
}

async function rescheduleAppointment(
  appointmentId,
  newDateTime
) {
  if (!newDateTime) {
    setAppointmentActionMessage(
      "Please select a new appointment date and time."
    );
    return;
  }

  setAppointmentUpdating(appointmentId);
  setAppointmentActionMessage("");

  try {
    const selectedDate = new Date(newDateTime);

    if (Number.isNaN(selectedDate.getTime())) {
      throw new Error("Please select a valid date and time.");
    }

    const response = await fetch(
      `${API_URL}/appointments/${appointmentId}/reschedule`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          appointment_datetime: selectedDate.toISOString(),
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to reschedule appointment."
      );
    }

    setAppointmentActionMessage(
      `Appointment #${appointmentId} rescheduled successfully.`
    );

    await loadPatientDashboard();
  } catch (error) {
    setAppointmentActionMessage(
      error.message || "Unable to reschedule appointment."
    );
  } finally {
    setAppointmentUpdating(null);
  }
}

  async function updateCareActionStatus(actionId, status) {
    setCareActionUpdating(actionId);
    setCarePlanMessage("");

    try {
      const response = await fetch(
        `${API_URL}/care-actions/${actionId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to update care action.");
      }

      setCarePlanMessage("Care action updated successfully.");
      await loadPatientDashboard();
    } catch (error) {
      setCarePlanMessage(
        error.message || "Unable to update care action."
      );
    } finally {
      setCareActionUpdating(null);
    }
  }

  function updateGapReport(actionId, field, value) {
    setGapReports((previous) => ({
      ...previous,
      [actionId]: {
        ...(previous[actionId] || emptyGapReport),
        [field]: value,
      },
    }));
  }

  async function reportCareGap(event, actionId) {
    event.preventDefault();

    const report = gapReports[actionId] || emptyGapReport;

    setGapSubmitting(actionId);
    setCarePlanMessage("");

    try {
      const response = await fetch(
        `${API_URL}/care-actions/${actionId}/report-gap`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({
            barrier: report.barrier,
            patient_notes: report.patient_notes?.trim() || null,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to report care gap.");
      }

      setCarePlanMessage(
        "Your problem has been reported to your care team."
      );

      setGapReports((previous) => ({
        ...previous,
        [actionId]: emptyGapReport,
      }));

      await loadPatientDashboard();
    } catch (error) {
      setCarePlanMessage(
        error.message || "Unable to report care gap."
      );
    } finally {
      setGapSubmitting(null);
    }
  }

   const loadDoctorDashboard = useCallback(async () => {
    if (!user?.token) return;

    setDoctorLoading(true);
    setDoctorError("");
    setDoctorMessage("");

    try {
      const headers = {
        Authorization: `Bearer ${user.token}`,
      };

          
const [
  appointmentResponse,
  careGapResponse,
  availabilityResponse,
  notificationsResponse,
  careManagementResponse,
] = await Promise.all([
  fetch(`${API_URL}/doctors/appointments`, { headers }),
  fetch(`${API_URL}/doctors/care-gaps`, { headers }),
  fetch(`${API_URL}/doctors/availability`, { headers }),
  fetch(`${API_URL}/doctors/me/notifications`, { headers }),
  fetch(`${API_URL}/doctors/care-management/history`, { headers }),
]);


          
const [
  appointmentData,
  careGapData,
  availabilityData,
  notificationsData,
  careManagementData,
] = await Promise.all([
  appointmentResponse.json(),
  careGapResponse.json(),
  availabilityResponse.json(),
  notificationsResponse.json(),
  careManagementResponse.json(),
]);

      if (!appointmentResponse.ok) {
        throw new Error(
          appointmentData.detail || "Unable to load appointments."
        );
      }

      if (!careGapResponse.ok) {
        throw new Error(
          careGapData.detail || "Unable to load care gaps."
        );
      }

      if (!availabilityResponse.ok) {
        throw new Error(
          availabilityData.detail || "Unable to load availability schedules."
        );
      }
      if (!careManagementResponse.ok) {
  throw new Error(
    careManagementData.detail || "Unable to load care management history."
  );
}
const profileResponse = await fetch(
  `${API_URL}/doctors/me`,
  {
    headers: {
      Authorization: `Bearer ${user.token}`,
    },
  }
);

const profileData = await profileResponse.json();

if (!profileResponse.ok) {
  throw new Error(
    profileData.detail || "Unable to load doctor profile."
  );
}

setDoctorProfile(profileData);
      setDoctorAppointments(
        Array.isArray(appointmentData) ? appointmentData : []
      );

      setDoctorCareGaps(
        Array.isArray(careGapData) ? careGapData : []
      );

      setDoctorSchedules(
        Array.isArray(availabilityData) ? availabilityData : []
      );
            setDoctorNotifications(
        Array.isArray(notificationsData) ? notificationsData : []
      );
      setDoctorCareManagement(
         Array.isArray(careManagementData.care_plans) ? careManagementData.care_plans
    : []
          );
    } catch (error) {
      setDoctorError(
        error.message || "Unable to load doctor dashboard."
      );
    } finally {
      setDoctorLoading(false);
    }
    }, [user?.token]);
    async function saveDoctorLocation() {
  if (!doctorProfile || !user?.token) return;

  if (
    !doctorProfile.clinic_address?.trim() ||
    !doctorProfile.location_name?.trim() ||
    doctorProfile.latitude == null ||
    doctorProfile.longitude == null
  ) {
    setDoctorLocationMessage("Please select a location and enter the clinic address.");
    return;
  }

  setDoctorLocationSaving(true);
  setDoctorLocationMessage("");

  try {
    const params = new URLSearchParams({
      clinic_address: doctorProfile.clinic_address,
      location_name: doctorProfile.location_name,
      latitude: String(doctorProfile.latitude),
      longitude: String(doctorProfile.longitude),
    });

    const response = await fetch(
      `${API_URL}/doctors/me/location?${params}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to save clinic location.");
    }

    setDoctorLocationMessage("Clinic location saved successfully.");
  } catch (error) {
    setDoctorLocationMessage(error.message);
  } finally {
    setDoctorLocationSaving(false);
  }
}
      async function markDoctorNotificationRead(notificationId) {
    try {
      const response = await fetch(
        `${API_URL}/doctors/me/notifications/${notificationId}/read`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to mark notification as read."
        );
      }

      setDoctorNotifications((previous) =>
        previous.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )
      );
    } catch (error) {
      setDoctorError(
        error.message || "Unable to update notification."
      );
    }
  }

  async function loadDoctorVideoSession(appointmentId) {
  if (!user?.token) return;

  setDoctorVideoLoading((previous) => ({
    ...previous,
    [appointmentId]: true,
  }));

  setDoctorVideoError((previous) => ({
    ...previous,
    [appointmentId]: "",
  }));

  try {
    const response = await fetch(
      `${API_URL}/doctors/appointments/${appointmentId}/video-session`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to load video consultation."
      );
    }

    setDoctorVideoSessions((previous) => ({
      ...previous,
      [appointmentId]: data,
    }));
  } catch (error) {
    setDoctorVideoError((previous) => ({
      ...previous,
      [appointmentId]:
        error.message || "Unable to load video consultation.",
    }));
  } finally {
    setDoctorVideoLoading((previous) => ({
      ...previous,
      [appointmentId]: false,
    }));
  }
}
async function joinDoctorVideoSession(appointmentId) {
  if (!user?.token) return;

  setDoctorVideoLoading((previous) => ({
    ...previous,
    [appointmentId]: true,
  }));

  setDoctorVideoError((previous) => ({
    ...previous,
    [appointmentId]: "",
  }));

  try {
    const response = await fetch(
      `${API_URL}/doctors/appointments/${appointmentId}/video-session/join`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to join video consultation."
      );
    }

    setDoctorVideoSessions((previous) => ({
      ...previous,
      [appointmentId]: data,
    }));
  } catch (error) {
    setDoctorVideoError((previous) => ({
      ...previous,
      [appointmentId]:
        error.message || "Unable to join video consultation.",
    }));
  } finally {
    setDoctorVideoLoading((previous) => ({
      ...previous,
      [appointmentId]: false,
    }));
  }
}
async function endDoctorVideoSession(appointmentId) {
  if (!user?.token) return;

  setDoctorVideoLoading((previous) => ({
    ...previous,
    [appointmentId]: true,
  }));

  setDoctorVideoError((previous) => ({
    ...previous,
    [appointmentId]: "",
  }));

  try {
    const response = await fetch(
      `${API_URL}/doctors/appointments/${appointmentId}/video-session/end`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to end video consultation."
      );
    }

    setDoctorVideoSessions((previous) => ({
      ...previous,
      [appointmentId]: data,
    }));
  } catch (error) {
    setDoctorVideoError((previous) => ({
      ...previous,
      [appointmentId]:
        error.message || "Unable to end video consultation.",
    }));
  } finally {
    setDoctorVideoLoading((previous) => ({
      ...previous,
      [appointmentId]: false,
    }));
  }
}
    async function loadDoctorPatientRecords(patientId) {
    if (!user?.token || !patientId) return;

    setDoctorRecordsLoading((previous) => ({
      ...previous,
      [patientId]: true
    }));

    setDoctorRecordsError((previous) => ({
      ...previous,
      [patientId]: ""
    }));

    try {
      const response = await fetch(
        `${API_URL}/doctors/patients/${patientId}/medical-records`,
        {
          headers: {
            Authorization: `Bearer ${user.token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to load patient medical records."
        );
      }

      setDoctorPatientRecords((previous) => ({
        ...previous,
        [patientId]: Array.isArray(data) ? data : []
      }));
    } catch (error) {
      setDoctorRecordsError((previous) => ({
        ...previous,
        [patientId]: error.message || "Unable to load medical records."
      }));
    } finally {
      setDoctorRecordsLoading((previous) => ({
        ...previous,
        [patientId]: false
      }));
    }
  }

    async function downloadDoctorMedicalRecord(recordId, filename) {
    if (!user?.token) return;

    try {
      const response = await fetch(
        `${API_URL}/doctors/medical-records/${recordId}/download`,
        {
          headers: {
            Authorization: `Bearer ${user.token}`
          }
        }
      );

      if (!response.ok) {
        let errorMessage = "Unable to download medical record.";

        try {
          const errorData = await response.json();
          errorMessage = errorData.detail || errorMessage;
        } catch {
          // Keep the default error message.
        }

        throw new Error(errorMessage);
      }

      const blob = await response.blob();
      const fileUrl = window.URL.createObjectURL(blob);
      const downloadLink = document.createElement("a");

      downloadLink.href = fileUrl;
      downloadLink.download = filename || "medical-record";
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();

      window.URL.revokeObjectURL(fileUrl);
    } catch (error) {
      setDoctorError(
        error.message || "Unable to download medical record."
      );
    }
  }
  async function addDoctorAvailability() {
    if (!user?.token) return;

    setDoctorError("");
    setDoctorMessage("");
    setAvailabilitySubmitting(true);

    try {
      const response = await fetch(
        `${API_URL}/doctors/availability`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({
            day_of_week: Number(availabilityForm.day_of_week),
            start_time: availabilityForm.start_time,
            end_time: availabilityForm.end_time,
            slot_duration_minutes: Number(
              availabilityForm.slot_duration_minutes
            ),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to add availability schedule."
        );
      }

      await loadDoctorDashboard();

      setAvailabilityForm({
        day_of_week: "0",
        start_time: "09:00",
        end_time: "17:00",
        slot_duration_minutes: "30",
      });

      setDoctorMessage("Availability schedule added successfully.");
    } catch (error) {
      setDoctorError(
        error.message || "Unable to add availability schedule."
      );
    } finally {
      setAvailabilitySubmitting(false);
    }
  }

    async function deactivateDoctorAvailability(availabilityId) {
    if (!user?.token) return;

    const confirmed = window.confirm(
      "Are you sure you want to deactivate this availability schedule? Patients will no longer be able to book new appointments in this time slot."
    );

    if (!confirmed) return;

    setDoctorError("");
    setDoctorMessage("");
    setAvailabilitySubmitting(true);

    try {
      const response = await fetch(
        `${API_URL}/doctors/availability/${availabilityId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to deactivate availability schedule."
        );
      }

      await loadDoctorDashboard();

      setDoctorMessage(
        "Availability schedule deactivated successfully."
      );
    } catch (error) {
      setDoctorError(
        error.message || "Unable to deactivate availability schedule."
      );
    } finally {
      setAvailabilitySubmitting(false);
    }
  }
  async function updateAppointmentStatus(appointmentId, status) {
    setDoctorError("");
    setDoctorMessage("");

    try {
      const response = await fetch(
        `${API_URL}/doctors/appointments/${appointmentId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to update appointment.");
      }

      setDoctorMessage(`Appointment ${status} successfully.`);
      await loadDoctorDashboard();
    } catch (error) {
      setDoctorError(error.message || "Unable to update appointment.");
    }
  }

  function updateConsultationForm(appointmentId, field, value) {
    setConsultationForms((previous) => ({
      ...previous,
      [appointmentId]: {
        ...(previous[appointmentId] || emptyConsultation),
        [field]: value,
      },
    }));
  }

  function updateCarePlanForm(appointmentId, field, value) {
  setCarePlanForms((previous) => ({
    ...previous,
    [appointmentId]: {
      ...(previous[appointmentId] || createEmptyCarePlan()),
      [field]: value,
    },
  }));
}

function updateCarePlanAction(appointmentId, actionIndex, field, value) {
  setCarePlanForms((previous) => {
    const currentForm =
      previous[appointmentId] || createEmptyCarePlan();

    const updatedActions = currentForm.actions.map((action, index) =>
      index === actionIndex
        ? { ...action, [field]: value }
        : action
    );

    return {
      ...previous,
      [appointmentId]: {
        ...currentForm,
        actions: updatedActions,
      },
    };
  });
}

function addCarePlanAction(appointmentId) {
  setCarePlanForms((previous) => {
    const currentForm =
      previous[appointmentId] || createEmptyCarePlan();

    if (currentForm.actions.length >= 30) {
      return previous;
    }

    return {
      ...previous,
      [appointmentId]: {
        ...currentForm,
        actions: [
          ...currentForm.actions,
          { ...emptyCarePlanAction },
        ],
      },
    };
  });
}

function removeCarePlanAction(appointmentId, actionIndex) {
  setCarePlanForms((previous) => {
    const currentForm =
      previous[appointmentId] || createEmptyCarePlan();

    if (currentForm.actions.length <= 1) {
      return previous;
    }

    return {
      ...previous,
      [appointmentId]: {
        ...currentForm,
        actions: currentForm.actions.filter(
          (_, index) => index !== actionIndex
        ),
      },
    };
  });
}

  async function submitConsultation(event, appointmentId) {
    event.preventDefault();

    const consultation = consultationForms[appointmentId];

    if (
      !consultation?.diagnosis?.trim() ||
      !consultation?.consultation_notes?.trim() ||
      !consultation?.treatment_plan?.trim()
    ) {
      setDoctorError("Please complete all consultation fields.");
      return;
    }

    setConsultationSubmitting(appointmentId);
    setDoctorError("");
    setDoctorMessage("");

    try {
      const response = await fetch(
        `${API_URL}/doctors/appointments/${appointmentId}/consultation`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({
            diagnosis: consultation.diagnosis.trim(),
            consultation_notes: consultation.consultation_notes.trim(),
            treatment_plan: consultation.treatment_plan.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to save consultation.");
      }

      setDoctorMessage("Consultation saved successfully.");

      setConsultationForms((previous) => {
        const updated = { ...previous };
        delete updated[appointmentId];
        return updated;
      });

      await loadDoctorDashboard();
    } catch (error) {
      setDoctorError(error.message || "Unable to save consultation.");
    } finally {
      setConsultationSubmitting(null);
    }
  }

  async function submitCarePlan(event, appointmentId) {
    event.preventDefault();

    const carePlan = carePlanForms[appointmentId] || createEmptyCarePlan();

    if (!carePlan.title?.trim()) {
      setDoctorError("Please enter a care plan title.");
      return;
    }

    if (
      !carePlan.actions.length ||
      carePlan.actions.length > 30 ||
      carePlan.actions.some((action) => !action.title?.trim() || action.title.trim().length < 2)
    ) {
      setDoctorError("Add 1–30 valid care actions. Each action title must contain at least 2 characters.");
      return;
    }

    setCarePlanSubmitting(appointmentId);
    setDoctorError("");
    setDoctorMessage("");

    try {
      const response = await fetch(
        `${API_URL}/doctors/appointments/${appointmentId}/care-plan`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({
            title: carePlan.title.trim(),
            summary: carePlan.summary.trim() || null,
            actions: carePlan.actions.map((action) => ({
              action_type: action.action_type,
              title: action.title.trim(),
              instructions: action.instructions.trim() || null,
              due_date: action.due_date
                ? new Date(action.due_date).toISOString()
                : null,
            })),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to create care plan.");
      }

      setDoctorMessage(
        `Care plan created successfully for Appointment #${appointmentId}.`
      );

      setCreatedCarePlanAppointments((previous) =>
        previous.includes(appointmentId)
          ? previous
          : [...previous, appointmentId]
      );

      setCarePlanForms((previous) => {
        const updated = { ...previous };
        delete updated[appointmentId];
        return updated;
      });

      await loadDoctorDashboard();
    } catch (error) {
      setDoctorError(error.message || "Unable to create care plan.");
    } finally {
      setCarePlanSubmitting(null);
    }
  }  

async function resolveCareGap(gapId, doctorResponse) {
  if (!doctorResponse?.trim() || doctorResponse.trim().length < 5) {
    setDoctorError("Please enter at least 5 characters in your response.");
    return;
  }

  setResolvingGap(gapId);
  setDoctorError("");
  setDoctorMessage("");

  try {
    const response = await fetch(
      `${API_URL}/doctors/care-gaps/${gapId}/resolve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          doctor_response: doctorResponse.trim(),
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to resolve care gap.");
    }

    setDoctorMessage("Care gap resolved successfully.");
    await loadDoctorDashboard();
  } catch (error) {
    setDoctorError(error.message || "Unable to resolve care gap.");
  } finally {
    setResolvingGap(null);
  }
}

  function updateMedicationField(event) {
    setMedicationForm({
      ...medicationForm,
      [event.target.name]: event.target.value,
    });
  }

  async function addMedication(event) {
    event.preventDefault();
    setMedicationSubmitting(true);
    setMedicationMessage("");

    try {
      const response = await fetch(`${API_URL}/medications`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          medicine_name: medicationForm.medicine_name,
          dosage: medicationForm.dosage,
          frequency: medicationForm.frequency,
          instructions: medicationForm.instructions || null,
          start_date: medicationForm.start_date,
          end_date: medicationForm.end_date || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to save medication.");
      }

      setMedicationMessage("Medication added successfully!");
      setMedicationForm(emptyMedication);
      await loadPatientDashboard();
    } catch (error) {
      setMedicationMessage(
        error.message || "Unable to save medication."
      );
    } finally {
      setMedicationSubmitting(false);
    }
  }

  function logout() {
    setUser(null);
    setDoctors([]);
    setPatientProfile(null);
    setMedications([]);
    setConsultations([]);
    setPatientCarePlans([]);
    setDoctorAppointments([]);
    setDoctorCareGaps([]);
    setDoctorGapResponses({});
    setConsultationForms({});
    setGapReports({});
    setPatientError("");
    setDoctorError("");
    setDoctorMessage("");
    setMedicationForm(emptyMedication);
    setMedicationMessage("");
    setCarePlanMessage("");
    setForm(emptyForm);
    setMessage("You have logged out.");
  }

  const pageStyle = {
    minHeight: "100vh",
    background: "#f4f7fb",
    color: "#17243a",
    padding: "30px 5%",
  };

  const cardStyle = {
    background: "#ffffff",
    borderRadius: "14px",
    padding: "22px",
    boxShadow: "0 4px 18px rgba(20, 40, 80, 0.07)",
  };
    const labelStyle = {
    display: "block",
    color: "#334155",
    fontSize: "14px",
    fontWeight: 600,
    marginBottom: "8px",
  };
  const inputStyle = {
    width: "100%",
    padding: "12px",
    border: "1px solid #d7e1eb",
    borderRadius: "8px",
    fontSize: "14px",
    marginBottom: "12px",
    fontFamily: "inherit",
    boxSizing: "border-box",
  };

  const sectionTitleStyle = {
    color: "#153b70",
    marginTop: 0,
  };

  const statusStyle = (status) => {
    const colors = {
      pending: { background: "#fff7ed", color: "#c2410c" },
      accepted: { background: "#eff6ff", color: "#1d4ed8" },
      rejected: { background: "#fef2f2", color: "#b91c1c" },
      completed: { background: "#ecfdf5", color: "#047857" },
      cancelled: { background: "#f1f5f9", color: "#475569" },
      missed: { background: "#fef2f2", color: "#b91c1c" },
      unresolved: { background: "#fff7ed", color: "#c2410c" },
      resolved: { background: "#ecfdf5", color: "#047857" },
    };

    return {
      ...(colors[status] || colors.pending),
      display: "inline-block",
      padding: "6px 10px",
      borderRadius: "20px",
      fontSize: "12px",
      fontWeight: 700,
      textTransform: "capitalize",
    };
  };
    
  useEffect(() => {
    if (user?.role === "admin") {
      loadDoctors();
    }

    if (user?.role === "patient") {
      loadPatientDashboard();
    }

    if (
      user?.role === "doctor" &&
      user?.verificationStatus === "approved"
    ) {
      loadDoctorDashboard();
    }
  }, [user, loadDoctors, loadPatientDashboard, loadDoctorDashboard]);

  if (handoffPending) {
    return <main role="status" style={{ padding: "2rem" }}>Connecting to CareLoop securely...</main>;
  }

  if (user?.role === "admin") {
    const pendingCount = doctors.filter(
      (doctor) => doctor.verification_status === "pending"
    ).length;
     const navigateAdminSection = (sectionId) => {
  setAdminActiveSection(sectionId);
  window.scrollTo({ top: 0, behavior: "smooth" });
};
    const approvedCount = doctors.filter(
      (doctor) => doctor.verification_status === "approved"
    ).length;


    return (
    <div className="admin-dashboard-layout" style={pageStyle}>
      <aside className="admin-sidebar">
  <div className="admin-sidebar-logo">
    CARELOOP <span>360°</span>
  </div>

 
<p className="admin-sidebar-label">ADMIN MENU</p>

<button
  type="button"
  className={`admin-sidebar-link ${
    adminActiveSection === "admin-overview" ? "active" : ""
  }`}
  onClick={() => navigateAdminSection("admin-overview")}
>
  ◫ Overview
</button>

<button
  type="button"
  className={`admin-sidebar-link ${
    adminActiveSection === "admin-doctors" ? "active" : ""
  }`}
  onClick={() => navigateAdminSection("admin-doctors")}
>
  ◷ Doctor Management
</button>


  

  <button
    type="button"
    className="admin-sidebar-logout"
    onClick={logout}
  >
    Logout
  </button>
</aside>

<main className="admin-main-content">
      <header style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "15px",
        marginBottom: "30px"
      }}>
          <div>
            <h1 style={{ margin: 0, color: "#153b70" }}>
              CARELOOP <span style={{ color: "#16a6a1" }}>360°</span>
            </h1>
            <p style={{ margin: "5px 0", color: "#64748b" }}>
              Administration Portal
            </p>
          </div>
         
        </header>
        
       <section style={{
  display: adminActiveSection === "admin-overview" ? "block" : "none",
  marginBottom: "28px"
}}>
         <h2 id="admin-overview">Welcome to CARELOOP 360 Admin Dashboard</h2>
          <p style={{ color: "#64748b" }}>
            Manage doctors and monitor healthcare platform activity.
          </p>
        </section>

        <section style={{
  display: adminActiveSection === "admin-overview" ? "grid" : "none",
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "18px",
          marginBottom: "30px"
        }}>
          <div style={cardStyle}>
            <p style={{ color: "#64748b", margin: 0 }}>Total Doctors</p>
            <h2 style={{ fontSize: "32px", margin: "10px 0" }}>
              {doctors.length}
            </h2>
          </div>

          <div style={cardStyle}>
            <p style={{ color: "#64748b", margin: 0 }}>Pending Approval</p>
            <h2 style={{
              fontSize: "32px",
              margin: "10px 0",
              color: "#d97706"
            }}>
              {pendingCount}
            </h2>
          </div>

          <div style={cardStyle}>
            <p style={{ color: "#64748b", margin: 0 }}>Approved Doctors</p>
            <h2 style={{
              fontSize: "32px",
              margin: "10px 0",
              color: "#059669"
            }}>
              {approvedCount}
            </h2>
          </div>
        </section>

        <section
  style={{
    ...cardStyle,
    display: adminActiveSection === "admin-doctors" ? "block" : "none",
  }}
>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "18px"
          }}>
            <div>
              <h2 id="admin-doctors" style={{ margin: 0 }}>Doctor Management</h2>
              <p style={{ color: "#64748b", marginBottom: 0 }}>
                Review registrations and manage doctor verification.
              </p>
            </div>

            <button className="primary-button" onClick={loadDoctors}>
              Refresh
            </button>
          </div>

          {doctorsLoading && <p>Loading doctors...</p>}

          {doctorError && (
            <p style={{ color: "#dc2626" }}>{doctorError}</p>
          )}

          {!doctorsLoading && doctors.length === 0 && !doctorError && (
            <p>No doctors are registered yet.</p>
          )}

          {!doctorsLoading && doctors.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: "850px",
                textAlign: "left"
              }}>
                <thead>
                  <tr style={{ background: "#edf3fa" }}>
                    {[
                      "Doctor",
                      "Specialization",
                      "Qualification",
                      "Hospital",
                      "Experience",
                      "Status",
                      "Actions"
                    ].map((heading) => (
                      <th key={heading} style={{
                        padding: "13px",
                        borderBottom: "1px solid #dbe3ee"
                      }}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {doctors.map((doctor) => (
                    <tr key={doctor.id}>
                      <td style={{
                        padding: "13px",
                        borderBottom: "1px solid #e5eaf1"
                      }}>
                        <strong>{doctor.full_name}</strong>
                        <br />
                        <small>{doctor.email}</small>
                      </td>

                      <td style={{
                        padding: "13px",
                        borderBottom: "1px solid #e5eaf1"
                      }}>
                        {doctor.specialization}
                      </td>

                      <td style={{
                        padding: "13px",
                        borderBottom: "1px solid #e5eaf1"
                      }}>
                        {doctor.qualification}
                      </td>

                      <td style={{
                        padding: "13px",
                        borderBottom: "1px solid #e5eaf1"
                      }}>
                        {doctor.hospital_name}
                      </td>

                      <td style={{
                        padding: "13px",
                        borderBottom: "1px solid #e5eaf1"
                      }}>
                        {doctor.experience_years} years
                      </td>

                      <td style={{
                        padding: "13px",
                        borderBottom: "1px solid #e5eaf1"
                      }}>
                        <strong>{doctor.verification_status}</strong>
                      </td>

                      <td style={{
                        padding: "13px",
                        borderBottom: "1px solid #e5eaf1"
                      }}>
                        {doctor.verification_status !== "approved" && (
                          <button
                            style={{
                              background: "#059669",
                              color: "white",
                              border: 0,
                              borderRadius: "6px",
                              padding: "8px 10px",
                              cursor: "pointer",
                              marginRight: "6px"
                            }}
                            onClick={() =>
                              updateDoctorStatus(doctor.id, "approved")
                            }
                          >
                            Approve
                          </button>
                        )}

                        {doctor.verification_status !== "rejected" && (
                          <button
                            style={{
                              background: "#dc2626",
                              color: "white",
                              border: 0,
                              borderRadius: "6px",
                              padding: "8px 10px",
                              cursor: "pointer"
                            }}
                            onClick={() =>
                              updateDoctorStatus(doctor.id, "rejected")
                            }
                          >
                            Reject
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
                  </section>
        </main>
      </div>
    );
  }

  if (user?.role === "patient") {
        if (patientLoading || !patientProfile) {
      return (
        <div style={pageStyle}>
          <h2>Loading your CARELOOP 360 dashboard...</h2>
          {patientError && (
            <p style={{ color: "red" }}>{patientError}</p>
          )}
        </div>
      );
    }
    

    if (!patientProfile.onboarding_completed) {
      return (
        <div style={{
          ...pageStyle,
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          padding: "24px",
        }}>
          <div style={{
            width: "100%",
            maxWidth: "520px",
            background: "#ffffff",
            padding: "32px",
            borderRadius: "18px",
            boxShadow: "0 10px 35px rgba(0,0,0,0.08)",
          }}>
            <h1 style={{ color: "#0f766e" }}>CARELOOP 360°</h1>
            <h2>Welcome! Let's personalize your healthcare.</h2>
            <p style={{ color: "#64748b" }}>
              Complete these steps once to get started.
                       </p>

            {onboardingStep === "language" ? (
              <>
                <h3>Step 1: Choose your preferred language</h3>
                <p>Select the language you are comfortable using.</p>

               
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                    gap: "12px",
                    marginBottom: "22px",
                  }}
                >
                  {[
                    { name: "English", label: "English" },
                    { name: "Telugu", label: "తెలుగు" },
                    { name: "Hindi", label: "हिन्दी" },
                    { name: "Tamil", label: "தமிழ்" },
                    { name: "Kannada", label: "ಕನ್ನಡ" },
                    { name: "Malayalam", label: "മലയാളം" },
                    { name: "Bengali", label: "বাংলা" },
                    { name: "Marathi", label: "मराठी" },
                    { name: "Urdu", label: "اردو" },
                  ].map((language) => (
                    <button
                      key={language.name}
                      type="button"
                      onClick={() => setOnboardingLanguage(language.name)}
                      style={{
                        padding: "16px 10px",
                        borderRadius: "12px",
                        border:
                          onboardingLanguage === language.name
                            ? "2px solid #0f766e"
                            : "1px solid #cbd5e1",
                        background:
                          onboardingLanguage === language.name
                            ? "#ccfbf1"
                            : "#ffffff",
                        color:
                          onboardingLanguage === language.name
                            ? "#115e59"
                            : "#334155",
                        fontWeight:
                          onboardingLanguage === language.name ? "700" : "500",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                      }}
                    >
                      {language.label}
                      {onboardingLanguage === language.name && " ✓"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setOnboardingStep("location")}
                  style={{ width: "100%" }}
                >
                  Continue
                </button>
              </>
            ) : (
              <>
                <h3>Step 2: Select your location</h3>
                <p>
                  We use your location to help find nearby doctors,
                  hospitals, clinics and diagnostic laboratories.
                </p>




                <button
                  type="button"
                  className="primary-button"
                  onClick={handleUseCurrentLocation}
                  disabled={onboardingSaving}
                  style={{ width: "100%", marginBottom: "16px" }}
                >
                  Use Current Location
                </button>

                <p style={{ textAlign: "center" }}>OR</p>

                <label>Enter your city or PIN code</label>
                <input
                  type="text"
                  value={onboardingLocationType === "manual"
                    ? onboardingLocationName
                    : ""}
                 onChange={(event) => {
  setOnboardingLocationName(event.target.value);
  setOnboardingLocationType("manual");
  setOnboardingCoordinates(null);
  setLocationSuggestionSelected(false);
  setLocationSuggestions([]);
}}
                  placeholder="Example: Vijayawada or 520001"
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    marginTop: "8px",
                    marginBottom: "18px",
                    boxSizing: "border-box",
                  }}
                />

                {onboardingLocationType === "current" &&
                  onboardingCoordinates && (
                    <p style={{ color: "#0f766e" }}>
                      Current location detected successfully.
                    </p>
                  )}

                <button
                  type="button"
                  className="primary-button"
                  onClick={savePatientOnboarding}
                  disabled={
                    onboardingSaving ||
                    !onboardingLocationName.trim() ||
                    (onboardingLocationType === "current" &&
                      !onboardingCoordinates)
                  }
                  style={{ width: "100%" }}
                >
                  {onboardingSaving ? "Saving..." : "Save & Continue"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOnboardingStep("language");
                    setOnboardingError("");
                  }}
                  style={{
                    width: "100%",
                    marginTop: "12px",
                    padding: "10px",
                  }}
                >
                  Back
                </button>
              </>
            )}

            {onboardingError && (
              <p style={{ color: "#dc2626", marginTop: "16px" }}>
                {onboardingError}
              </p>
            )}
          </div>
        </div>
      );
    }

  
const navigatePatientSection = (sectionId) => {
  setPatientActiveSection(sectionId);
  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
};
    const totalCareActions = patientCarePlans.reduce(
      (total, plan) => total + (plan.actions?.length || 0),
      0
    );

    const completedCareActions = patientCarePlans.reduce(
      (total, plan) =>
        total +
        (plan.actions || []).filter(
          (action) => action.status === "completed"
        ).length,
      0
    );

   return (
  <div className="patient-dashboard-layout" style={pageStyle}>
  <aside className="patient-sidebar">
    <div className="patient-sidebar-logo">
      CARELOOP <span>360°</span>
    </div>

    <p className="patient-sidebar-label">PATIENT MENU</p>

    {[
      { id: "health-ai", label: "AI Health Assistant", icon: "AI" },
      { id: "overview", label: "Overview", icon: "⌂" },
      { id: "profile", label: "My Profile", icon: "♙" },
      { id: "appointments-booking", label: "Book Appointment", icon: "+" },
      { id: "my-appointments", label: "My Appointments", icon: "▣" },
      { id: "medications", label: "Medications", icon: "✚" },
      { id: "care-plans", label: "Care Plans", icon: "♡" },
      { id: "medical-records", label: "Medical Records", icon: "▤" },
            {
        id: "notifications",
        label: `Notifications${patientNotifications.filter((item) => !item.is_read).length > 0 ? ` (${patientNotifications.filter((item) => !item.is_read).length})` : ""}`,
        icon: "🔔",
      },
      { id: "consultations", label: "Consultations", icon: "☏" },
    ].map((item) => (
      <button
        key={item.id}
        type="button"
        className={`patient-sidebar-link ${
          patientActiveSection === item.id ? "active" : ""
        }`}
        onClick={() => navigatePatientSection(item.id)}
      >
        <span>{item.icon}</span>
        {item.label}
      </button>
    ))}

    <button
      type="button"
      className="patient-sidebar-logout"
      onClick={logout}
    >
      Logout
    </button>
  </aside>

        <main className="patient-main-content">
          {patientActiveSection === "health-ai" && <HealthAssistant key={user.token} token={user.token} apiUrl={API_URL} onExpired={logout} />}
        <header style={{
                    display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "15px",
          marginBottom: "30px"
        }}>
          <div>
            <h1 style={{ margin: 0, color: "#153b70" }}>
              CARELOOP <span style={{ color: "#16a6a1" }}>360°</span>
            </h1>
            <p style={{ margin: "5px 0", color: "#64748b" }}>
              Patient Portal
            </p>
          </div>

          <button className="primary-button" onClick={logout}>
            Logout
          </button>
               </header>

        {/* PATIENT LOCATION SELECTOR */}
        <div style={{
          marginBottom: "25px",
          position: "relative"
        }}>
          <button
            type="button"
            onClick={() => {
              setShowLocationMenu(!showLocationMenu);
              setLocationEditMode(false);
              setOnboardingError("");
            }}
            style={{
              background: "#ffffff",
              border: "1px solid #dbe5ef",
              borderRadius: "10px",
              padding: "12px 18px",
              cursor: "pointer",
              color: "#153b70",
              fontWeight: "600",
              display: "flex",
              alignItems: "center",
              gap: "10px"
            }}
          >
            📍 {patientProfile?.location_name || "Add your location"}
            <span>⌄</span>
          </button>

          {showLocationMenu && (
            <div style={{
              marginTop: "12px",
              padding: "18px",
              background: "#ffffff",
              border: "1px solid #dbe5ef",
              borderRadius: "12px",
              maxWidth: "420px",
              boxShadow: "0 5px 18px rgba(0,0,0,0.06)"
            }}>
              <h3 style={{ marginTop: 0, color: "#153b70" }}>
                Update Your Location
              </h3>

              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setLocationEditMode(true);
                  handleUseCurrentLocation();
                }}
                style={{ width: "100%", marginBottom: "12px" }}
              >
                📍 Use Current Location
              </button>

              <button
                type="button"
                onClick={() => {
                  setLocationEditMode(true);
                    setLocationSuggestionSelected(false);
  setLocationSuggestions([]);
  setLocationSearchLoading(false);
                  setOnboardingLocationType("manual");
                  setOnboardingLocationName(
                    patientProfile?.location_type === "manual"
                      ? patientProfile.location_name || ""
                      : ""
                  );
                  setOnboardingCoordinates(null);
                  setOnboardingError("");
                }}
                style={{
                  width: "100%",
                  padding: "12px",
                  background: "#f1f5f9",
                  border: "1px solid #dbe5ef",
                  borderRadius: "8px",
                  cursor: "pointer",
                  color: "#153b70",
                  fontWeight: "600"
                }}
              >
                Add Location Manually
              </button>

              {locationEditMode && (
                <div style={{ marginTop: "15px" }}>
                  <label style={{
                    display: "block",
                    marginBottom: "7px",
                    color: "#153b70",
                    fontWeight: "600"
                  }}>
                    City, Area or PIN Code
                  </label>

                  <input
                    type="text"
                    value={onboardingLocationName}
                    onChange={(event) => {
                      setOnboardingLocationName(event.target.value);
                      setOnboardingLocationType("manual");
                      setOnboardingCoordinates(null);
                    }}
                    placeholder="Enter your city, area or PIN code"
                    style={{
                      width: "100%",
                      padding: "12px",
                      border: "1px solid #cbd5e1",
                      borderRadius: "8px",
                      boxSizing: "border-box"
                    }}
                  />

                  {locationSearchLoading && (
                    <p style={{ fontSize: "13px", color: "#64748b" }}>
                      Searching locations...
                    </p>
                  )}

                  {locationSuggestions.length > 0 && (
                    <div
                      style={{
                        marginTop: "6px",
                        border: "1px solid #bbf7d0",
                        borderRadius: "8px",
                        background: "#ffffff",
                        maxHeight: "200px",
                        overflowY: "auto",
                      }}
                    >
                      {locationSuggestions.map((suggestion, index) => (
                        <button
                          key={`${suggestion.latitude}-${suggestion.longitude}-${index}`}
                          type="button"
                          onClick={() => {
                            setOnboardingLocationName(
                              suggestion.location_name
                            );
                            setOnboardingCoordinates({
                              latitude: suggestion.latitude,
                              longitude: suggestion.longitude,
                            });
                            setLocationSuggestionSelected(true);
                            setOnboardingLocationType("manual");
                            setLocationSuggestions([]);
                            setOnboardingError("");
                          }}
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "11px 12px",
                            textAlign: "left",
                            background: "#ffffff",
                            border: "none",
                            borderBottom: "1px solid #f0fdf4",
                            cursor: "pointer",
                            color: "#166534",
                          }}
                        >
                          {suggestion.location_name}
                        </button>
                      ))}
                    </div>
                  )}

                  {!locationSearchLoading &&
                   !locationSuggestionSelected &&
                    onboardingLocationName.trim().length >= 3 &&
                    locationSuggestions.length === 0 && (
                      <p style={{ fontSize: "13px", color: "#64748b" }}>
                        No matching locations found.
                      </p>
                    )}


                  {onboardingError && (
                    <p style={{ color: "#dc2626", fontSize: "13px" }}>
                      {onboardingError}
                    </p>
                  )}

                  <button
                    type="button"
                    className="primary-button"
                    onClick={savePatientLocation}
                    disabled={onboardingSaving}
                    style={{ width: "100%", marginTop: "12px" }}
                  >
                    {onboardingSaving ? "Saving..." : "Save Location"}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowLocationMenu(false);
                  setLocationEditMode(false);
                  setOnboardingError("");
                }}
                style={{
                  marginTop: "12px",
                  background: "transparent",
                  border: "none",
                  color: "#64748b",
                  cursor: "pointer"
                }}
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <section style={{
  display: patientActiveSection === "overview" ? "block" : "none",
  marginBottom: "25px"
}}>
          <span className="tagline">YOUR HEALTHCARE WORKSPACE</span>

          <h2 style={{ color: "#153b70", marginBottom: "8px" }}>
            Welcome back{patientProfile?.full_name
              ? `, ${patientProfile.full_name}`
              : "!"}
          </h2>

          <p style={{ color: "#64748b" }}>
            Manage your profile, medications, consultations and care journey.
          </p>
        </section>

        {patientLoading && (
          <p>Loading your healthcare information...</p>
        )}

        {patientError && (
          <div style={{
            ...cardStyle,
            color: "#b91c1c",
            marginBottom: "20px"
          }}>
            {patientError}

            <button
              className="primary-button"
              onClick={loadPatientDashboard}
              style={{ display: "block", marginTop: "12px" }}
            >
              Retry
            </button>
          </div>
        )}

        <section id="overview" style={{
          display: patientActiveSection === "overview" ? "grid" : "none",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "18px",
          marginBottom: "25px"
        }}>
          <div style={cardStyle}>
            <p style={{ color: "#64748b", margin: 0 }}>My Medications</p>
            <h2 style={{
              fontSize: "34px",
              color: "#0d9d93",
              margin: "10px 0"
            }}>
              {medications.length}
            </h2>
            <p style={{ color: "#64748b", margin: 0 }}>
              Medicines in your record
            </p>
          </div>

          <div style={cardStyle}>
            <p style={{ color: "#64748b", margin: 0 }}>My Consultations</p>
            <h2 style={{
              fontSize: "34px",
              color: "#0d9d93",
              margin: "10px 0"
            }}>
              {consultations.length}
            </h2>
            <p style={{ color: "#64748b", margin: 0 }}>
              Consultation records
            </p>
          </div>

          <div style={cardStyle}>
            <p style={{ color: "#64748b", margin: 0 }}>Care Plan Actions</p>
            <h2 style={{
              fontSize: "34px",
              color: "#0d9d93",
              margin: "10px 0"
            }}>
              {completedCareActions}/{totalCareActions}
            </h2>
            <p style={{ color: "#64748b", margin: 0 }}>
              Completed actions
            </p>
          </div>

          <div style={cardStyle}>
            <p style={{ color: "#64748b", margin: 0 }}>Account</p>
            <h2 style={{ fontSize: "24px", margin: "10px 0" }}>
              Active
            </h2>
            <p style={{ color: "#64748b", margin: 0 }}>
              Your secure session is active
            </p>
          </div>
        </section>
<section id="profile" style={{
  display: patientActiveSection === "profile" ? "block" : "none",
  ...cardStyle,
  marginBottom: "25px"
}}>
          <h2 style={sectionTitleStyle}>My Profile</h2>

          {patientProfile ? (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "15px"
            }}>
              <div>
                <p style={{ color: "#64748b", marginBottom: "5px" }}>
                  Full name
                </p>
                <strong>{patientProfile.full_name}</strong>
              </div>

              <div>
                <p style={{ color: "#64748b", marginBottom: "5px" }}>
                  Email address
                </p>
                <strong>{patientProfile.email}</strong>
              </div>

              <div>
                <p style={{ color: "#64748b", marginBottom: "5px" }}>
                  Patient ID
                </p>
                <strong>{patientProfile.id}</strong>
              </div>

              <div>
                <p style={{ color: "#64748b", marginBottom: "5px" }}>
                  Registered on
                </p>
                <strong>
                  {patientProfile.created_at
                    ? new Date(patientProfile.created_at).toLocaleDateString()
                    : "Not available"}
                </strong>
              </div>
            </div>
          ) : (
            !patientLoading && <p>Profile information is unavailable.</p>
          )}
        </section>


        {/* BOOK AN APPOINTMENT SECTION */}
        {/* FIND NEARBY DOCTORS SECTION */}
<section
  id="nearby-doctors"
  style={{
    display: patientActiveSection === "overview" ? "block" : "none",
    ...cardStyle,
    marginBottom: "25px",
  }}
>
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "12px",
    }}
  >
    <div>
      <h2 style={sectionTitleStyle}>
        Find Nearby Doctors
      </h2>
      <p style={{ color: "#64748b" }}>
        Discover approved doctors within 25 km of your location.
      </p>
    </div>

    <button
      type="button"
      className="primary-button"
      onClick={loadNearbyDoctors}
      disabled={nearbyDoctorsLoading}
    >
      {nearbyDoctorsLoading ? "Searching..." : "Refresh Doctors"}
    </button>
  </div>

  {nearbyDoctorsError && (
    <p style={{ color: "#dc2626", marginTop: "15px" }}>
      {nearbyDoctorsError}
    </p>
  )}

  {nearbyDoctorsLoading ? (
    <p>Finding doctors near your location...</p>
  ) : nearbyDoctors.length === 0 ? (
    !nearbyDoctorsError && (
      <p style={{ color: "#64748b" }}>
        No approved doctors found within 25 km of your location.
      </p>
    )
  ) : (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
        gap: "16px",
        marginTop: "20px",
      }}
    >
      {nearbyDoctors.map((doctor) => (
        <div
          key={doctor.doctor_id}
          style={{
            border: "1px solid #bbf7d0",
            borderRadius: "12px",
            padding: "18px",
            background: "#f0fdf4",
          }}
        >
          <h3 style={{ color: "#166534", marginTop: 0 }}>
            {doctor.doctor_name}
          </h3>

          <p>
            <strong>Specialization:</strong>{" "}
            {doctor.specialization}
          </p>

          <p>
            <strong>Qualification:</strong>{" "}
            {doctor.qualification}
          </p>

          <p>
            <strong>Experience:</strong>{" "}
            {doctor.experience_years} years
          </p>

          <p>
            <strong>Hospital:</strong>{" "}
            {doctor.hospital_name || "Not specified"}
          </p>

          <p>
            <strong>Clinic Address:</strong>{" "}
            {doctor.clinic_address || "Not specified"}
          </p>

          <p>
            <strong>Location:</strong>{" "}
            {doctor.location_name}
          </p>

          <p style={{ color: "#15803d", fontWeight: "bold" }}>
            📍 {doctor.distance_km} km away
          </p>
        </div>
      ))}
    </div>
  )}
</section>
{/* NEARBY HEALTHCARE SERVICES */}
<section
  id="nearby-healthcare-services"
  style={{
    display: patientActiveSection === "overview" ? "block" : "none",
    ...cardStyle,
    marginBottom: "25px"
  }}
>
  <h2 style={sectionTitleStyle}>
    Nearby Healthcare Services
  </h2>

  <p style={{ color: "#64748b" }}>
    Find hospitals, clinics, diagnostic labs, medical shops and scan centres
    within 10 km of your location.
  </p>

  <select
    style={inputStyle}
    value={nearbyServicesCategory}
    onChange={(event) =>
      setNearbyServicesCategory(event.target.value)
    }
  >
    <option value="hospitals">Hospitals</option>
    <option value="clinics">Clinics</option>
    <option value="labs">Diagnostic Labs</option>
    <option value="medical_shops">Medical Shops</option>
    <option value="xray_scans">X-ray & Scan Centres</option>
  </select>

  {nearbyServicesLoading && (
    <p>Searching nearby healthcare services...</p>
  )}

  {nearbyServicesError && (
    <p style={{ color: "#dc2626" }}>
      {nearbyServicesError}
    </p>
  )}

  {!nearbyServicesLoading && !nearbyServicesError &&
    nearbyServices.length === 0 && (
      <p style={{ color: "#64748b" }}>
{nearbyServicesCategory === "xray_scans"
  ? "No X-ray or scan centres found within 10 km. Try expanding your search area or check again later."
  : "No healthcare services found in this category within 10 km."}
      </p>
    )}

  <div
    style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
      gap: "16px",
      marginTop: "20px",
    }}
  >
    {nearbyServices.map((place, index) => (
      <div
        key={`${place.name}-${index}`}
        style={{
          border: "1px solid #bbf7d0",
          borderRadius: "12px",
          padding: "18px",
          background: "#f0fdf4",
        }}
      >
        <h3 style={{ color: "#166534", marginTop: 0 }}>
          {place.name}
        </h3>

        <p><strong>Address:</strong> {place.address}</p>

        <p><strong>Phone:</strong> {place.phone || "Not available"}</p>

        <p>
          <strong>Distance:</strong> {place.distance_km} km
        </p>

        {place.website && (
          <a
            href={place.website}
            target="_blank"
            rel="noreferrer"
          >
            Visit Website
          </a>
        )}
      </div>
    ))}
  </div>
</section>
        <section id="appointments-booking" style={{
  display: patientActiveSection === "appointments-booking" ? "block" : "none",
  ...cardStyle,
  marginBottom: "25px"
}}>
          <h2 style={sectionTitleStyle}>Book an Appointment</h2>

          <p style={{ color: "#64748b" }}>
            Choose an approved doctor, select an available date and time,
            and submit your appointment request.
          </p>

          <form onSubmit={bookAppointment}>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "15px"
            }}>
              <select
                style={inputStyle}
                value={appointmentForm.doctor_id}
                onChange={handleAppointmentDoctorChange}
                required
              >
                <option value="">Select a doctor</option>

                {availableDoctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.full_name} — {doctor.specialization}
                  </option>
                ))}
              </select>

              <input
                style={inputStyle}
                type="date"
                value={selectedAppointmentDate}
                onChange={handleAppointmentDateChange}
                disabled={!appointmentForm.doctor_id}
                required
              />

              <select
                style={inputStyle}
                value={selectedAppointmentTime}
                onChange={handleAppointmentTimeChange}
                disabled={!selectedAppointmentDate || doctorAvailability.length === 0}
                required
              >
                <option value="">Select an available time</option>

                {generateAvailableSlots(
                  doctorAvailability,
                  selectedAppointmentDate
                ).map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            {availableDoctors.length === 0 && (
              <p style={{ color: "#dc2626" }}>
                No approved doctors are currently available.
              </p>
            )}

            {appointmentForm.doctor_id && doctorAvailability.length === 0 && (
              <p style={{ color: "#64748b" }}>
                This doctor has no active availability schedule.
              </p>
            )}

            {selectedAppointmentDate &&
              doctorAvailability.length > 0 &&
              generateAvailableSlots(
                doctorAvailability,
                selectedAppointmentDate
              ).length === 0 && (
                <p style={{ color: "#dc2626" }}>
                  No available slots for this date. Please select another date.
                </p>
              )}

            <textarea
              style={{
                ...inputStyle,
                minHeight: "90px",
                resize: "vertical",
                marginTop: "15px"
              }}
              placeholder="Reason for appointment (minimum 5 characters)"
              value={appointmentForm.reason}
              onChange={(event) =>
                setAppointmentForm((previous) => ({
                  ...previous,
                  reason: event.target.value,
                }))
              }
              minLength={5}
              maxLength={1000}
              required
            />

            <button
              className="primary-button"
              type="submit"
              disabled={appointmentBooking || availableDoctors.length === 0}
            >
              {appointmentBooking ? "Submitting..." : "Book Appointment"}
            </button>
          </form>

          {appointmentMessage && (
            <p style={{
              color: appointmentMessage.toLowerCase().includes("successfully")
                ? "#059669"
                : "#dc2626",
              marginTop: "15px"
            }}>
              {appointmentMessage}
            </p>
          )}
        </section>

                {/* MY APPOINTMENTS SECTION */}
        
{/* MY APPOINTMENTS SECTION */}
<section id="my-appointments" style={{
  display: patientActiveSection === "my-appointments" ? "block" : "none",
  ...cardStyle,
  marginBottom: "25px"
}}>
  <h2 style={sectionTitleStyle}>My Appointments</h2>

  {appointmentActionMessage && (
    <p style={{
      color: appointmentActionMessage.toLowerCase().includes("successfully")
        ? "#15803d"
        : "#dc2626",
      marginBottom: "15px"
    }}>
      {appointmentActionMessage}
    </p>
  )}

  {patientAppointments.length === 0 ? (
    <p style={{ color: "#64748b" }}>
      You haven't booked any appointments yet.
    </p>
  ) : (
    patientAppointments.map((appointment) => {
      const doctor = availableDoctors.find(
        (item) => item.id === appointment.doctor_id
      );

      const canManageAppointment = [
        "pending",
        "accepted"
      ].includes(appointment.status);

      const isUpdating =
        appointmentUpdating === appointment.id;

      return (
        <div
          key={appointment.id}
          style={{
            padding: "15px",
            marginBottom: "12px",
            border: "1px solid #e2e8f0",
            borderRadius: "10px"
          }}
        >
          <h3>Appointment #{appointment.id}</h3>

          <p>
            <strong>Doctor:</strong>{" "}
            {doctor?.full_name || `Doctor #${appointment.doctor_id}`}
          </p>

          <p>
            <strong>Date and Time:</strong>{" "}
            {new Date(
              appointment.appointment_datetime
            ).toLocaleString()}
          </p>

          <p>
            <strong>Reason:</strong> {appointment.reason}
          </p>

          <p>
            <strong>Status:</strong>{" "}
            <span style={statusStyle(appointment.status)}>
              {appointment.status}
            </span>
          </p>
          {appointment.status === "accepted" && (
  <div style={{
    marginTop: "15px",
    padding: "15px",
    border: "1px solid #bfdbfe",
    borderRadius: "10px",
    background: "#eff6ff"
  }}>
    <h4 style={{ marginTop: 0 }}>
      Live Video Consultation
    </h4>

    {patientVideoError[appointment.id] && (
      <p style={{ color: "#dc2626" }}>
        {patientVideoError[appointment.id]}
      </p>
    )}

    {!patientVideoSessions[appointment.id] ? (
      <button
        type="button"
        disabled={patientVideoLoading[appointment.id]}
        onClick={() => startPatientVideoSession(appointment.id)}
        style={{
          background: "#2563eb",
          color: "#fff",
          border: 0,
          padding: "10px 16px",
          borderRadius: "8px",
          cursor: "pointer"
        }}
      >
        {patientVideoLoading[appointment.id]
          ? "Creating session..."
          : "Create Video Session"}
      </button>
    ) : (
      <>
        <p>
          <strong>Session status:</strong>{" "}
          {patientVideoSessions[appointment.id].status}
        </p>

        {patientVideoSessions[appointment.id].status !== "ended" && (
          <>
            <button
              type="button"
              disabled={patientVideoLoading[appointment.id]}
              onClick={() => joinPatientVideoSession(appointment.id)}
              style={{
                background: "#2563eb",
                color: "#fff",
                border: 0,
                padding: "10px 16px",
                borderRadius: "8px",
                cursor: "pointer",
                marginRight: "10px"
              }}
            >
              {patientVideoLoading[appointment.id]
                ? "Please wait..."
                : "Join Video Consultation"}
            </button>

            <a
              href={`https://meet.jit.si/${patientVideoSessions[appointment.id].room_id}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#1d4ed8", fontWeight: 600 }}
            >
              Open Video Room
            </a>
          </>
        )}

        {patientVideoSessions[appointment.id].status === "active" && (
          <button
            type="button"
            disabled={patientVideoLoading[appointment.id]}
            onClick={() => endPatientVideoSession(appointment.id)}
            style={{
              display: "block",
              marginTop: "12px",
              background: "#dc2626",
              color: "#fff",
              border: 0,
              padding: "10px 16px",
              borderRadius: "8px",
              cursor: "pointer"
            }}
          >
            End Consultation
          </button>
        )}
      </>
    )}
  </div>
)}

          {canManageAppointment && (
            <div style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              marginTop: "15px"
            }}>
              <input
                type="datetime-local"
                style={{
                  ...inputStyle,
                  flex: "1",
                  minWidth: "200px"
                }}
                min={new Date(
                  Date.now() + 60000
                ).toISOString().slice(0, 16)}
                id={`reschedule-${appointment.id}`}
                disabled={isUpdating}
              />

              <button
                type="button"
                disabled={isUpdating}
                onClick={() => {
                  const input = document.getElementById(
                    `reschedule-${appointment.id}`
                  );

                  rescheduleAppointment(
                    appointment.id,
                    input?.value
                  );
                }}
                style={{
                  background: "#2563eb",
                  color: "#fff",
                  border: 0,
                  padding: "10px 16px",
                  borderRadius: "8px",
                  cursor: isUpdating ? "not-allowed" : "pointer",
                  opacity: isUpdating ? 0.6 : 1
                }}
              >
                {isUpdating ? "Please wait..." : "Reschedule"}
              </button>

              <button
                type="button"
                disabled={isUpdating}
                onClick={() => {
                  const confirmed = window.confirm(
                    `Are you sure you want to cancel appointment #${appointment.id}?`
                  );

                  if (confirmed) {
                    cancelAppointment(appointment.id);
                  }
                }}
                style={{
                  background: "#dc2626",
                  color: "#fff",
                  border: 0,
                  padding: "10px 16px",
                  borderRadius: "8px",
                  cursor: isUpdating ? "not-allowed" : "pointer",
                  opacity: isUpdating ? 0.6 : 1
                }}
              >
                {isUpdating ? "Please wait..." : "Cancel"}
              </button>
            </div>
          )}
        </div>
      );
    })
  )}
</section>

<section id="notifications" style={{
  display: patientActiveSection === "notifications" ? "block" : "none",
  ...cardStyle,
  marginBottom: "25px"
}}>
  <h2 style={sectionTitleStyle}>Notifications</h2>

  <p style={{ color: "#64748b" }}>
    You have {patientNotifications.filter((item) => !item.is_read).length} unread notifications.
  </p>

  {patientNotifications.length === 0 ? (
    <p style={{ color: "#64748b" }}>
      No notifications yet.
    </p>
  ) : (
    patientNotifications.map((notification) => (
      <div
        key={notification.id}
        style={{
          padding: "15px",
          marginBottom: "12px",
          border: "1px solid #e2e8f0",
          borderRadius: "10px",
          background: notification.is_read ? "#fff" : "#eff6ff"
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          {notification.title}
        </h3>

        <p>{notification.message}</p>

        <small style={{ color: "#64748b" }}>
          {new Date(notification.created_at).toLocaleString()}
        </small>

        {!notification.is_read && (
          <button
            type="button"
            onClick={() => markPatientNotificationRead(notification.id)}
            style={{
              display: "block",
              marginTop: "12px",
              background: "#2563eb",
              color: "#fff",
              border: 0,
              padding: "9px 14px",
              borderRadius: "8px",
              cursor: "pointer"
            }}
          >
            Mark as Read
          </button>
        )}
      </div>
    ))
  )}
</section>

<section style={{
  display: patientActiveSection === "medications" ? "block" : "none",
  ...cardStyle,
  marginBottom: "25px"
}}>
  <h2 style={sectionTitleStyle}>Add a Medication</h2>

          <p style={{ color: "#64748b" }}>
            Enter medication details to save them to your personal record.
          </p>

          <form onSubmit={addMedication}>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "10px"
            }}>
              <input
                style={inputStyle}
                name="medicine_name"
                placeholder="Medicine name"
                value={medicationForm.medicine_name}
                onChange={updateMedicationField}
                minLength={2}
                maxLength={150}
                required
              />

              <input
                style={inputStyle}
                name="dosage"
                placeholder="Dosage (e.g. 500 mg)"
                value={medicationForm.dosage}
                onChange={updateMedicationField}
                maxLength={100}
                required
              />

              <input
                style={inputStyle}
                name="frequency"
                placeholder="Frequency (e.g. Twice daily)"
                value={medicationForm.frequency}
                onChange={updateMedicationField}
                minLength={2}
                maxLength={100}
                required
              />

              <input
                style={inputStyle}
                type="date"
                name="start_date"
                value={medicationForm.start_date}
                onChange={updateMedicationField}
                required
              />
              <input
                style={inputStyle}
                type="date"
                name="end_date"
                value={medicationForm.end_date}
                min={medicationForm.start_date || undefined}
                onChange={updateMedicationField}
              />
            </div>

            <textarea
              style={{
                ...inputStyle,
                minHeight: "85px",
                resize: "vertical"
              }}
              name="instructions"
              placeholder="Instructions (optional)"
              value={medicationForm.instructions}
              onChange={updateMedicationField}
            />

            <button
              className="primary-button"
              type="submit"
              disabled={medicationSubmitting}
            >
              {medicationSubmitting ? "Saving..." : "Add Medication"}
            </button>
          </form>

          {medicationMessage && (
            <p style={{
              color: medicationMessage.toLowerCase().includes("successfully")
                ? "#059669"
                : "#dc2626",
              marginTop: "15px"
            }}>
              {medicationMessage}
            </p>
          )}
        </section>

<section id="medications" style={{
  display: patientActiveSection === "medications" ? "block" : "none",
  ...cardStyle,
  marginBottom: "25px"
}}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px"
          }}>
            <h2 style={sectionTitleStyle}>My Medications</h2>
            <button
              className="primary-button"
              onClick={loadPatientDashboard}
              disabled={patientLoading}
            >
              Refresh
            </button>
          </div>

          {medications.length === 0 && !patientLoading ? (
            <p style={{ color: "#64748b" }}>
              No medications have been added yet.
            </p>
          ) : (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: "15px"
            }}>
              {medications.map((medication) => (
                <div
                  key={medication.id}
                  style={{
                    padding: "18px",
                    border: "1px solid #e1eaf1",
                    borderRadius: "12px",
                    background: "#fbfdff"
                  }}
                >
                  <h3 style={{ marginTop: 0, color: "#153b70" }}>
                    {medication.medicine_name}
                  </h3>
                  <p><strong>Dosage:</strong> {medication.dosage}</p>
                  <p><strong>Frequency:</strong> {medication.frequency}</p>
                  {medication.instructions && (
                    <p><strong>Instructions:</strong> {medication.instructions}</p>
                  )}
                  <p><strong>Start date:</strong> {medication.start_date}</p>
                  <p>
                    <strong>End date:</strong> {medication.end_date || "Not specified"}
                  </p>
                                   <div style={{
                    marginTop: "18px",
                    paddingTop: "15px",
                    borderTop: "1px solid #e1eaf1"
                  }}>
                    <h4 style={{ color: "#153b70", marginTop: 0 }}>
                      Dose Tracking
                    </h4>

                    <div style={{
                      display: "flex",
                      gap: "8px",
                      flexWrap: "wrap"
                    }}>
                      <button
                        className="primary-button"
                        disabled={!!medicationDoseLoading[medication.id]}
                        onClick={() =>
                          recordMedicationDose(medication.id, "taken")
                        }
                      >
                        Mark as Taken
                      </button>

                      <button
                        disabled={!!medicationDoseLoading[medication.id]}
                        onClick={() =>
                          recordMedicationDose(medication.id, "missed")
                        }
                        style={{
                          padding: "10px 14px",
                          border: "1px solid #dc2626",
                          borderRadius: "8px",
                          background: "#fff",
                          color: "#dc2626",
                          cursor: "pointer"
                        }}
                      >
                        Mark as Missed
                      </button>

                      <button
                        disabled={!!medicationDoseLoading[medication.id]}
                        onClick={() =>
                          loadMedicationDoseHistory(medication.id)
                        }
                        style={{
                          padding: "10px 14px",
                          border: "1px solid #64748b",
                          borderRadius: "8px",
                          background: "#fff",
                          color: "#334155",
                          cursor: "pointer"
                        }}
                      >
                        View Dose History
                      </button>
                    </div>

                    {medicationDoseMessages[medication.id] && (
                      <p style={{ color: "#0d9488", marginTop: "10px" }}>
                        {medicationDoseMessages[medication.id]}
                      </p>
                    )}

                    {Object.prototype.hasOwnProperty.call(
                      medicationDoseHistory,
                      medication.id
                    ) && (
                      <div style={{ marginTop: "15px" }}>
                        <h4>Dose History</h4>

                        {medicationDoseHistory[medication.id].length === 0 ? (
                          <p>No doses recorded yet.</p>
                        ) : (
                          medicationDoseHistory[medication.id].map((dose) => (
                            <div
                              key={dose.id}
                              style={{
                                padding: "10px",
                                marginBottom: "8px",
                                borderRadius: "8px",
                                background: "#f1f5f9"
                              }}
                            >
                              <p>
                                <strong>Status:</strong> {dose.status}
                              </p>
                              <p>
                                <strong>Recorded:</strong>{" "}
                                {new Date(dose.recorded_at).toLocaleString()}
                              </p>
                              {dose.notes && (
                                <p><strong>Notes:</strong> {dose.notes}</p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  
                </div>
              ))}
            </div>
          )}
        </section>

        {/* PATIENT CARE PLAN SECTION */}
<section id="care-plans" style={{
  display: patientActiveSection === "care-plans" ? "block" : "none",
  ...cardStyle,
  marginBottom: "25px"
}}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px"
          }}>
            <div>
              <h2 style={sectionTitleStyle}>My Care Plans</h2>
              <p style={{ color: "#64748b", marginTop: 0 }}>
                Follow the care actions recommended by your doctor.
              </p>
            </div>

            <button
              className="primary-button"
              onClick={loadPatientDashboard}
              disabled={patientLoading}
            >
              Refresh Care Plans
            </button>
          </div>

          {carePlanMessage && (
            <p style={{
              padding: "12px",
              borderRadius: "8px",
              background: "#eff6ff",
              color: "#1d4ed8"
            }}>
              {carePlanMessage}
            </p>
          )}

          {patientCarePlans.length === 0 && !patientLoading ? (
            <p style={{ color: "#64748b" }}>
              No care plans are available yet. Your doctor can add a care plan
              after your consultation.
            </p>
          ) : (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: "16px"
            }}>
              {patientCarePlans.map((plan) => (
                <article
                  key={plan.id}
                  style={{
                    border: "1px solid #dce8f2",
                    borderRadius: "12px",
                    padding: "18px",
                    background: "#fbfdff"
                  }}
                >
                  <h3 style={{ color: "#153b70", marginTop: 0 }}>
                    {plan.title}
                  </h3>

                  {plan.summary && (
                    <p style={{
                      color: "#64748b",
                      whiteSpace: "pre-wrap"
                    }}>
                      {plan.summary}
                    </p>
                  )}

                  <p><strong>Care Plan ID:</strong> {plan.id}</p>
                  <p><strong>Appointment ID:</strong> {plan.appointment_id}</p>

                  <div style={{
                    borderTop: "1px solid #e1eaf1",
                    paddingTop: "12px",
                    marginTop: "12px"
                  }}>
                    <h4 style={{ color: "#153b70" }}>Recommended Actions</h4>

                    {(plan.actions || []).map((action) => {
                      const report =
                        gapReports[action.id] || emptyGapReport;

                      return (
                        <div
                          key={action.id}
                          style={{
                            background: "#ffffff",
                            border: "1px solid #e1eaf1",
                            borderRadius: "10px",
                            padding: "14px",
                            marginBottom: "12px"
                          }}
                        >
                          <div style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "8px",
                            flexWrap: "wrap"
                          }}>
                            <strong>{action.title}</strong>
                            <span style={statusStyle(action.status)}>
                              {action.status}
                            </span>
                          </div>

                          <p style={{
                            color: "#64748b",
                            fontSize: "13px",
                            textTransform: "capitalize"
                          }}>
                            Type: {action.action_type.replace("_", " ")}
                          </p>

                          {action.instructions && (
                            <p style={{
                              color: "#64748b",
                              whiteSpace: "pre-wrap"
                            }}>
                              {action.instructions}
                            </p>
                          )}

                          {action.due_date && (
                            <p style={{ fontSize: "13px" }}>
                              <strong>Due:</strong>{" "}
                              {new Date(action.due_date).toLocaleString()}
                            </p>
                          )}

                          {action.status === "pending" && (
                            <>
                              <button
                                type="button"
                                className="primary-button"
                                disabled={careActionUpdating === action.id}
                                onClick={() =>
                                  updateCareActionStatus(action.id, "completed")
                                }
                              >
                                {careActionUpdating === action.id
                                  ? "Updating..."
                                  : "Mark as Completed"}
                              </button>

                              <details style={{ marginTop: "14px" }}>
                                <summary style={{
                                  cursor: "pointer",
                                  color: "#b45309",
                                  fontWeight: 700
                                }}>
                                  Report a Problem
                                </summary>

                                <form
                                  onSubmit={(event) =>
                                    reportCareGap(event, action.id)
                                  }
                                  style={{ marginTop: "12px" }}
                                >
                                  <label style={{
                                    display: "block",
                                    fontWeight: 600,
                                    marginBottom: "6px"
                                  }}>
                                    What stopped you from completing this action?
                                  </label>

                                  <select
                                    style={inputStyle}
                                    value={report.barrier}
                                    onChange={(event) =>
                                      updateGapReport(
                                        action.id,
                                        "barrier",
                                        event.target.value
                                      )
                                    }
                                  >
                                    <option value="cost">Cost / Too expensive</option>
                                    <option value="distance">Distance / Travel difficulty</option>
                                    <option value="availability">No available appointment or service</option>
                                    <option value="forgot">I forgot</option>
                                    <option value="unclear_instructions">Instructions are unclear</option>
                                    <option value="other">Other problem</option>
                                  </select>

                                  <textarea
                                    style={{
                                      ...inputStyle,
                                      minHeight: "75px",
                                      resize: "vertical"
                                    }}
                                    placeholder="Explain your problem (optional)"
                                    value={report.patient_notes}
                                    maxLength={2000}
                                    onChange={(event) =>
                                      updateGapReport(
                                        action.id,
                                        "patient_notes",
                                        event.target.value
                                      )
                                    }
                                  />

                                  <button
                                    type="submit"
                                    disabled={gapSubmitting === action.id}
                                    style={{
                                      background: "#d97706",
                                      color: "#ffffff",
                                      border: 0,
                                      borderRadius: "8px",
                                      padding: "10px 16px",
                                      cursor: "pointer",
                                      fontWeight: 600
                                    }}
                                  >
                                    {gapSubmitting === action.id
                                      ? "Submitting..."
                                      : "Submit Problem"}
                                  </button>
                                </form>
                              </details>
                            </>
                          )}

                          {action.status === "missed" && (
                            <p style={{
                              color: "#b45309",
                              fontWeight: 600,
                              fontSize: "13px"
                            }}>
                              This action has been marked as missed. Contact
                              your care team for guidance.
                            </p>
                          )}
                                                    {action.care_gap_status === "resolved" && (
                            <div style={{
                              marginTop: "10px",
                              padding: "10px 12px",
                              background: "#ecfdf5",
                              border: "1px solid #a7f3d0",
                              borderRadius: "8px",
                              color: "#047857",
                              fontSize: "13px",
                              fontWeight: 600
                            }}>
                              ✓ Doctor reviewed – resolved
                            </div>
                          )}

                          {action.care_gap_status === "unresolved" && (
                            <div style={{
                              marginTop: "10px",
                              padding: "10px 12px",
                              background: "#fff7ed",
                              border: "1px solid #fed7aa",
                              borderRadius: "8px",
                              color: "#b45309",
                              fontSize: "13px",
                              fontWeight: 600
                            }}>
                              Waiting for doctor review
                            </div>
                          )}
                          {action.doctor_response && (
                            <div style={{
                              marginTop: "10px",
                              padding: "12px",
                              background: "#eff6ff",
                              border: "1px solid #bfdbfe",
                              borderRadius: "8px"
                            }}>
                              <strong style={{ color: "#1d4ed8" }}>
                                Doctor's response
                              </strong>
                              <p style={{
                                color: "#334155",
                                whiteSpace: "pre-wrap",
                                marginBottom: 0
                              }}>
                                {action.doctor_response}
                              </p>
                            </div>
                          )}

                          {action.status === "completed" && (
                            <p style={{
                              color: "#047857",
                              fontWeight: 600,
                              fontSize: "13px"
                            }}>
                              This care action has been completed.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

       <section id="medical-records" style={{
  display: patientActiveSection === "medical-records" ? "block" : "none",
  ...cardStyle
}}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px"
          }}>
            <div>
              <h2 style={sectionTitleStyle}>My Medical Records</h2>
              <p style={{ color: "#64748b", marginTop: 0 }}>
                Securely store and access your medical reports, prescriptions and lab results.
              </p>
            </div>

            <button
              className="primary-button"
              onClick={loadPatientDashboard}
              disabled={patientLoading}
            >
              Refresh Records
            </button>
          </div>

          <form
            onSubmit={uploadMedicalRecord}
            style={{
              display: "grid",
              gap: "12px",
              padding: "16px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              marginBottom: "20px"
            }}
          >
            <h3 style={{ margin: 0, color: "#0f172a" }}>
              Upload a Medical Document
            </h3>

            <input
              type="text"
              name="title"
              placeholder="Document title (e.g. Blood Test Report)"
              required
              maxLength={200}
              style={inputStyle}
            />

            <select
              name="record_type"
              required
              defaultValue="lab_report"
              style={inputStyle}
            >
              <option value="lab_report">Lab Report</option>
              <option value="prescription">Prescription</option>
              <option value="medical_report">Medical Report</option>
              <option value="discharge_summary">Discharge Summary</option>
              <option value="scan">Scan / Imaging Report</option>
              <option value="other">Other Document</option>
            </select>

            <textarea
              name="description"
              placeholder="Description (optional)"
              maxLength={2000}
              rows={3}
              style={{
                ...inputStyle,
                resize: "vertical"
              }}
            />

            <input
              type="file"
              name="file"
              required
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              style={inputStyle}
            />

            <p style={{
              margin: 0,
              color: "#64748b",
              fontSize: "13px"
            }}>
              Supported formats: PDF, JPG, JPEG and PNG. Maximum size: 10 MB.
            </p>

            <button
              type="submit"
              className="primary-button"
              disabled={medicalRecordUploading}
            >
              {medicalRecordUploading
                ? "Uploading..."
                : "Upload Medical Record"}
            </button>
          </form>

          {medicalRecordMessage && (
            <p role="status" style={{
              color: "#0d9488",
              fontWeight: 600
            }}>
              {medicalRecordMessage}
            </p>
          )}

          {medicalRecords.length === 0 ? (
            <p style={{ color: "#64748b" }}>
              No medical records uploaded yet.
            </p>
          ) : (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "15px"
            }}>
              {medicalRecords.map((record) => (
                <article
                  key={record.id}
                  style={{
                    padding: "16px",
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px",
                    background: "#ffffff"
                  }}
                >
                  <h3 style={{
                    margin: "0 0 8px",
                    color: "#0f172a"
                  }}>
                    {record.title}
                  </h3>

                  <p style={{
                    margin: "5px 0",
                    color: "#475569",
                    fontSize: "14px"
                  }}>
                    Type: {record.record_type.replaceAll("_", " ")}
                  </p>

                  <p style={{
                    margin: "5px 0",
                    color: "#475569",
                    fontSize: "14px"
                  }}>
                    File: {record.original_filename}
                  </p>

                  {record.description && (
                    <p style={{
                      color: "#64748b",
                      fontSize: "14px"
                    }}>
                      {record.description}
                    </p>
                  )}

                  <p style={{
                    color: "#64748b",
                    fontSize: "12px"
                  }}>
                    Uploaded: {new Date(record.created_at).toLocaleString()}
                  </p>

                  <button
                    type="button"
                    className="primary-button"
                    onClick={() =>
                      downloadMedicalRecord(
                        record.id,
                        record.original_filename
                      )
                    }
                  >
                    Download Document
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

       <section id="consultations" style={{
  display: patientActiveSection === "consultations" ? "block" : "none",
  ...cardStyle
}}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px"
          }}>
            <div>
              <h2 style={sectionTitleStyle}>My Consultations</h2>
              <p style={{ color: "#64748b", marginTop: 0 }}>
                View your consultation history and treatment plans.
              </p>
            </div>
            <button
              className="primary-button"
              onClick={loadPatientDashboard}
              disabled={patientLoading}
            >
              Refresh
            </button>
          </div>

          {consultations.length === 0 && !patientLoading ? (
            <p style={{ color: "#64748b" }}>
              No consultation records are available yet.
            </p>
          ) : (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "15px"
            }}>
              {consultations.map((consultation) => (
                <div
                  key={consultation.id}
                  style={{
                    padding: "18px",
                    border: "1px solid #dce8f2",
                    borderRadius: "12px",
                    background: "#fbfdff"
                  }}
                >
                  <h3 style={{ color: "#153b70", marginTop: 0 }}>
                    {consultation.diagnosis}
                  </h3>
                  <p>
                    <strong>Appointment ID:</strong> {consultation.appointment_id}
                  </p>
                  <p><strong>Doctor ID:</strong> {consultation.doctor_id}</p>
                  <div>
                    <strong>Consultation Notes</strong>
                    <p style={{ color: "#64748b", whiteSpace: "pre-wrap" }}>
                      {consultation.consultation_notes}
                    </p>
                  </div>
                  <div>
                    <strong>Treatment Plan</strong>
                    <p style={{ color: "#64748b", whiteSpace: "pre-wrap" }}>
                      {consultation.treatment_plan}
                    </p>
                  </div>
                  <p style={{
                    color: "#64748b",
                    fontSize: "13px",
                    borderTop: "1px solid #e1eaf1",
                    paddingTop: "10px"
                  }}>
                    <strong>Recorded on:</strong>{" "}
                    {consultation.created_at
                      ? new Date(consultation.created_at).toLocaleString()
                      : "Not available"}
                  </p>
                </div>
              ))}
            </div>
          )}
              </section>
      </main>
      </div>
    );
  }

  if (user?.role === "doctor") {
    const isApproved = user.verificationStatus === "approved";

    const pendingAppointments = doctorAppointments.filter(
      (appointment) => appointment.status === "pending"
    ).length;

    const acceptedAppointments = doctorAppointments.filter(
      (appointment) => appointment.status === "accepted"
    ).length;

    const completedAppointments = doctorAppointments.filter(
  (appointment) => appointment.status === "completed"
).length;


// DOCTOR SIDEBAR NAVIGATION

const navigateDoctorSection = (sectionId) => {
  setDoctorActiveSection(sectionId);
  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
};
return (
  <div className="doctor-dashboard-layout" style={pageStyle}>
    <aside className="doctor-sidebar">
  <div className="doctor-sidebar-logo">
    CARELOOP <span>360°</span>
  </div>

  <p className="doctor-sidebar-label">DOCTOR MENU</p>

  <button
    type="button"
    className={`doctor-sidebar-link ${
  doctorActiveSection === "doctor-overview" ? "active" : ""
}`}
    onClick={() => navigateDoctorSection("doctor-overview")}
  >
    ◫ Overview
  </button>

  <button
  type="button"
  className={`doctor-sidebar-link ${
    doctorActiveSection === "doctor-availability" ? "active" : ""
  }`}
  onClick={() => navigateDoctorSection("doctor-availability")}
>
    ◷ Availability
  </button>

  <button
  type="button"
  className={`doctor-sidebar-link ${
    doctorActiveSection === "doctor-care-gaps" ? "active" : ""
  }`}
  onClick={() => navigateDoctorSection("doctor-care-gaps")}
>
  ♡ Patient Care Gaps
</button>
   <button
  type="button"
  className={`doctor-sidebar-link ${
    doctorActiveSection === "doctor-care-management" ? "active" : ""
  }`}
  onClick={() => navigateDoctorSection("doctor-care-management")}
>
  ✚ Care Management
</button>

 <button
  type="button"
  className={`doctor-sidebar-link ${
    doctorActiveSection === "doctor-appointments" ? "active" : ""
  }`}
  onClick={() => navigateDoctorSection("doctor-appointments")}
>
  ▤ Appointments & Records
</button>
    <button
  type="button"
  className={`doctor-sidebar-link ${
    doctorActiveSection === "doctor-notifications" ? "active" : ""
  }`}
  onClick={() => navigateDoctorSection("doctor-notifications")}
>
  🔔 Notifications
  {doctorNotifications.filter((item) => !item.is_read).length > 0 &&
    ` (${doctorNotifications.filter((item) => !item.is_read).length})`}
</button>

  <button
    type="button"
    className="doctor-sidebar-logout"
    onClick={logout}
  >
    Logout
  </button>
</aside>
<main className="doctor-main-content">


    <header style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "15px",
      marginBottom: "30px"
    }}>
          <div>
            <h1 style={{ margin: 0, color: "#153b70" }}>
              CARELOOP <span style={{ color: "#16a6a1" }}>360°</span>
            </h1>
            <p style={{ margin: "5px 0", color: "#64748b" }}>
              Doctor Portal
            </p>
          </div>
          <button className="primary-button" onClick={logout}>Logout</button>
        </header>

       <section
  id="doctor-overview"
  style={{
    display: doctorActiveSection === "doctor-overview" ? "block" : "none",
    marginBottom: "25px",
  }}
>
          <span className="tagline">DOCTOR WORKSPACE</span>
          <h2 style={{ color: "#153b70", marginBottom: "8px" }}>
            Welcome{user.name && user.name !== "doctor" ? `, ${user.name}` : ""}
          </h2>
          <p style={{ color: "#64748b" }}>
            Manage appointments, record consultations and monitor patient care gaps.
          </p>
          <p>
            Account status:{" "}
            <strong style={{
              color: isApproved ? "#059669" : "#d97706",
              textTransform: "capitalize"
            }}>
              {user.verificationStatus || "Unknown"}
            </strong>
          </p>
        </section>
                {doctorProfile && (
         <section style={{
  display: doctorActiveSection === "doctor-overview" ? "block" : "none",
  ...cardStyle,
  marginBottom: "25px"
}}>
            <h3>My Clinic Location</h3>

            <label>Clinic / Hospital Address</label>
            <input
              type="text"
              value={doctorProfile.clinic_address || ""}
              placeholder="Enter full clinic address"
              onChange={(event) =>
                setDoctorProfile((previous) => ({
                  ...previous,
                  clinic_address: event.target.value,
                }))
              }
            />

            <label>Area, City or PIN Code</label>
            <input
              type="text"
              value={doctorProfile.location_name || ""}
              placeholder="Search your clinic location"
              autoComplete="off"
              onChange={(event) => {
                setDoctorProfile((previous) => ({
                  ...previous,
                  location_name: event.target.value,
                  latitude: null,
                  longitude: null,
                }));
                setProfileLocationSelected(false);
              }}
            />

            {profileLocationLoading && <p>Searching locations...</p>}

            {profileLocationSuggestions.map((suggestion, index) => (
              <button
                key={`${suggestion.latitude}-${suggestion.longitude}-${index}`}
                type="button"
                onClick={() => {
                  setDoctorProfile((previous) => ({
                    ...previous,
                    location_name: suggestion.location_name,
                    latitude: suggestion.latitude,
                    longitude: suggestion.longitude,
                  }));
                  setProfileLocationSelected(true);
                  setProfileLocationSuggestions([]);
                }}
              >
                {suggestion.location_name}
              </button>
            ))}

            <button
              type="button"
              onClick={saveDoctorLocation}
              disabled={doctorLocationSaving}
            >
              {doctorLocationSaving ? "Saving..." : "Save Clinic Location"}
            </button>

            {doctorLocationMessage && (
              <p>{doctorLocationMessage}</p>
            )}
          </section>
        )}

        {!isApproved ? (
          <section style={{
  display: doctorActiveSection === "doctor-overview" ? "block" : "none",
  ...cardStyle
}}>
            <h2 style={sectionTitleStyle}>Verification Pending</h2>
            <p>
              Your doctor account is registered, but an administrator must
              approve it before you can access patient appointments.
            </p>
          </section>
        ) : (
          <>
           <section style={{
  display: doctorActiveSection === "doctor-overview" ? "grid" : "none",
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
  gap: "18px",
  marginBottom: "25px"
}}>
              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: 0 }}>Total Appointments</p>
                <h2 style={{ fontSize: "32px", margin: "10px 0" }}>
                  {doctorAppointments.length}
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: 0 }}>Pending Requests</p>
                <h2 style={{ fontSize: "32px", margin: "10px 0", color: "#d97706" }}>
                  {pendingAppointments}
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: 0 }}>Accepted</p>
                <h2 style={{ fontSize: "32px", margin: "10px 0", color: "#2563eb" }}>
                  {acceptedAppointments}
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: 0 }}>Completed</p>
                <h2 style={{ fontSize: "32px", margin: "10px 0", color: "#059669" }}>
                  {completedAppointments}
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: 0 }}>Unresolved Care Gaps</p>
                <h2 style={{ fontSize: "32px", margin: "10px 0", color: "#d97706" }}>
                  {doctorCareGaps.length}
                </h2>
              </div>
            </section>
                       {/* DOCTOR AVAILABILITY MANAGEMENT */}
<section
  id="doctor-availability"
  style={{
    display: doctorActiveSection === "doctor-availability" ? "block" : "none",
    ...cardStyle,
    marginBottom: "25px"
  }}
>
              <h2 style={sectionTitleStyle}>
                Manage Your Availability
              </h2>

              <p style={{ color: "#64748b" }}>
                Set your weekly working hours so patients can book appointments
                during your available time slots.
              </p>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  addDoctorAvailability();
                }}
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "15px",
                  alignItems: "end",
                  marginBottom: "25px"
                }}
              >
                <div>
                  <label style={labelStyle}>Day of Week</label>
                  <select
                    value={availabilityForm.day_of_week}
                    onChange={(event) => setAvailabilityForm({
                      ...availabilityForm,
                      day_of_week: event.target.value
                    })}
                    style={inputStyle}
                    required
                  >
                    <option value="0">Monday</option>
                    <option value="1">Tuesday</option>
                    <option value="2">Wednesday</option>
                    <option value="3">Thursday</option>
                    <option value="4">Friday</option>
                    <option value="5">Saturday</option>
                    <option value="6">Sunday</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Start Time</label>
                  <input
                    type="time"
                    value={availabilityForm.start_time}
                    onChange={(event) => setAvailabilityForm({
                      ...availabilityForm,
                      start_time: event.target.value
                    })}
                    style={inputStyle}
                    required
                  />
                </div>

                <div>
                  <label style={labelStyle}>End Time</label>
                  <input
                    type="time"
                    value={availabilityForm.end_time}
                    onChange={(event) => setAvailabilityForm({
                      ...availabilityForm,
                      end_time: event.target.value
                    })}
                    style={inputStyle}
                    required
                  />
                </div>

                <div>
                  <label style={labelStyle}>Slot Duration</label>
                  <select
                    value={availabilityForm.slot_duration_minutes}
                    onChange={(event) => setAvailabilityForm({
                      ...availabilityForm,
                      slot_duration_minutes: event.target.value
                    })}
                    style={inputStyle}
                    required
                  >
                    <option value="10">10 minutes</option>
                    <option value="15">15 minutes</option>
                    <option value="20">20 minutes</option>
                    <option value="30">30 minutes</option>
                    <option value="45">45 minutes</option>
                    <option value="60">60 minutes</option>
                    <option value="90">90 minutes</option>
                    <option value="120">120 minutes</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={availabilitySubmitting}
                >
                  {availabilitySubmitting ? "Saving..." : "Add Schedule"}
                </button>
              </form>

              <div style={{
                borderTop: "1px solid #e2e8f0",
                paddingTop: "18px"
              }}>
                <h3 style={{ color: "#153b70", marginTop: 0 }}>
                  Your Weekly Schedules
                </h3>

                {doctorLoading && doctorSchedules.length === 0 && (
                  <p>Loading availability schedules...</p>
                )}

                {!doctorLoading && doctorSchedules.length === 0 ? (
                  <p style={{ color: "#64748b" }}>
                    No availability schedules added yet. Add your first
                    schedule above.
                  </p>
                ) : (
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
                    gap: "12px"
                  }}>
                    {doctorSchedules.map((schedule) => (
                      <article
                        key={schedule.id}
                        style={{
                          border: "1px solid #e2e8f0",
                          borderRadius: "10px",
                          padding: "15px",
                          background: schedule.is_active ? "#f0fdfa" : "#f8fafc"
                        }}
                      >
                        <div style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "10px"
                        }}>
                          <strong style={{ color: "#153b70" }}>
                            {[
                              "Monday",
                              "Tuesday",
                              "Wednesday",
                              "Thursday",
                              "Friday",
                              "Saturday",
                              "Sunday"
                            ][schedule.day_of_week] || "Unknown day"}
                          </strong>

                          <span style={{
                            color: schedule.is_active ? "#047857" : "#64748b",
                            fontSize: "12px",
                            fontWeight: "600"
                          }}>
                            {schedule.is_active ? "ACTIVE" : "INACTIVE"}
                          </span>
                        </div>

                        <p style={{
                          color: "#475569",
                          margin: "10px 0 5px"
                        }}>
                          {schedule.start_time?.slice(0, 5)} – {schedule.end_time?.slice(0, 5)}
                        </p>

                        <p style={{
                          color: "#64748b",
                          fontSize: "13px",
                          margin: "5px 0 12px"
                        }}>
                          Slot duration: {schedule.slot_duration_minutes} minutes
                        </p>

                        {schedule.is_active && (
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => deactivateDoctorAvailability(schedule.id)}
                            disabled={availabilitySubmitting}
                          >
                            Deactivate
                          </button>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>
            {/* DOCTOR CARE GAP SECTION */}
<section
  id="doctor-care-gaps"
  style={{
    display: doctorActiveSection === "doctor-care-gaps" ? "block" : "none",
    ...cardStyle,
    marginBottom: "25px"
  }}
>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
                marginBottom: "18px"
              }}>
                <div>
                  <h2 style={{ ...sectionTitleStyle, marginBottom: "5px" }}>
                    Patient Care Gaps
                  </h2>
                  <p style={{ color: "#64748b", margin: 0 }}>
                    Review patient-reported barriers and coordinate the next step.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={loadDoctorDashboard}
                  disabled={doctorLoading}
                >
                  {doctorLoading ? "Refreshing..." : "Refresh Dashboard"}
                </button>
              </div>
             
                          
              {doctorError && (
                <p style={{
                  color: "#b91c1c",
                  background: "#fef2f2",
                  padding: "12px",
                  borderRadius: "8px"
                }}>
                  {doctorError}
                </p>
              )}

              {doctorMessage && (
                <p style={{
                  color: "#047857",
                  background: "#ecfdf5",
                  padding: "12px",
                  borderRadius: "8px"
                }}>
                  {doctorMessage}
                </p>
              )}

              {doctorLoading && doctorCareGaps.length === 0 && (
                <p>Loading care gaps...</p>
              )}

              {!doctorLoading && doctorCareGaps.length === 0 ? (
                <div style={{
                  padding: "20px",
                  background: "#f8fafc",
                  borderRadius: "10px"
                }}>
                  <h3 style={{ color: "#153b70", marginTop: 0 }}>
                    No unresolved care gaps
                  </h3>
                  <p style={{ color: "#64748b", marginBottom: 0 }}>
                    Patient-reported care barriers will appear here. Review
                    this section regularly to help patients continue their care.
                  </p>
                </div>
              ) : (
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: "16px"
                }}>
                  {doctorCareGaps.map((gap) => (
                    <article
                      key={gap.id}
                      style={{
                        border: "1px solid #f1d5ad",
                        borderRadius: "12px",
                        padding: "18px",
                        background: "#fffdf8"
                      }}
                    >
                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px",
                        flexWrap: "wrap"
                      }}>
                        <h3 style={{ color: "#153b70", margin: 0 }}>
                          Care Gap #{gap.id}
                        </h3>
                        <span style={statusStyle(gap.status)}>
                          {gap.status}
                        </span>
                      </div>

                      <p><strong>Patient ID:</strong> {gap.patient_id}</p>
                      <p><strong>Care Action ID:</strong> {gap.action_id}</p>

                      <p>
                        <strong>Reported barrier:</strong>{" "}
                        <span style={{
                          textTransform: "capitalize",
                          color: "#b45309",
                          fontWeight: 700
                        }}>
                          {(gap.barrier || "").replaceAll("_", " ")}
                        </span>
                      </p>

                      <div style={{
                        background: "#ffffff",
                        border: "1px solid #e5e7eb",
                        padding: "12px",
                        borderRadius: "8px",
                        margin: "12px 0"
                      }}>
                        <strong>Patient's explanation</strong>
                        <p style={{
                          color: "#64748b",
                          whiteSpace: "pre-wrap",
                          marginBottom: 0
                        }}>
                          {gap.patient_notes || "No additional notes provided."}
                        </p>
                      </div>

                      <div style={{
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        padding: "12px",
                        borderRadius: "8px",
                        marginBottom: "14px"
                      }}>
                        <strong style={{ color: "#1d4ed8" }}>
                          Suggested next step
                        </strong>
                        <p style={{
                          color: "#334155",
                          whiteSpace: "pre-wrap",
                          marginBottom: 0
                        }}>
                          {gap.suggestion}
                        </p>
                      </div>

                      <p style={{
                        fontSize: "12px",
                        color: "#64748b"
                      }}>
                        <strong>Reported:</strong>{" "}
                        {gap.created_at
                          ? new Date(gap.created_at).toLocaleString()
                          : "Date unavailable"}
                      </p>

                     <textarea
  style={{
    ...inputStyle,
    minHeight: "85px",
    resize: "vertical",
  }}
  placeholder="Write your response or guidance for the patient (minimum 5 characters)"
  value={doctorGapResponses[gap.id] || ""}
  maxLength={2000}
  onChange={(event) =>
    setDoctorGapResponses((previous) => ({
      ...previous,
      [gap.id]: event.target.value,
    }))
  }
/>

<button
  type="button"
  className="primary-button"
  disabled={resolvingGap === gap.id}
  onClick={() =>
    resolveCareGap(gap.id, doctorGapResponses[gap.id])
  }
>
  {resolvingGap === gap.id
    ? "Resolving..."
    : "Mark as Resolved"}
</button>
                    </article>
                  ))}
                </div>
              )}
            </section>

                        {/* DOCTOR CARE MANAGEMENT HISTORY */}
            
<section
  id="doctor-care-management"
  style={{
    display: doctorActiveSection === "doctor-care-management" ? "block" : "none",
    ...cardStyle,
  }}
>
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "12px",
    }}
  >
    <div>
      <h2 style={sectionTitleStyle}>
        Care Management History
      </h2>
      <p style={{ color: "#64748b", marginBottom: 0 }}>
        Review care plans created for your patients, monitor
        their progress, and check reported barriers.
      </p>
    </div>

    <button
      type="button"
      className="primary-button"
      onClick={() =>
        setShowDoctorCareManagementHistory(
          !showDoctorCareManagementHistory
        )
      }
    >
      {showDoctorCareManagementHistory
        ? "Hide Care Management History"
        : "View Care Management History"}
    </button>
  </div>

  {showDoctorCareManagementHistory && (
    <div style={{ marginTop: "20px" }}>
      <input
        type="text"
        placeholder="Search by patient ID or care plan title"
        value={doctorCareManagementSearch}
        onChange={(event) =>
          setDoctorCareManagementSearch(event.target.value)
        }
        style={inputStyle}
      />

      {doctorCareManagement.length === 0 ? (
        <p style={{ color: "#64748b", marginTop: "18px" }}>
          No care plans have been created yet.
        </p>
      ) : (
        <div style={{ display: "grid", gap: "16px", marginTop: "18px" }}>
          {doctorCareManagement
            .filter((plan) => {
              const search = doctorCareManagementSearch
                .trim()
                .toLowerCase();

              return (
                !search ||
                String(plan.patient_id).includes(search) ||
                plan.title?.toLowerCase().includes(search)
              );
            })
            .map((plan) => (
              <article
                key={plan.id}
                style={{
                  border: "1px solid #d1d5db",
                  borderRadius: "12px",
                  padding: "16px",
                  background: "#fff",
                }}
              >
                <h3 style={{ marginTop: 0 }}>
                  {plan.title}
                </h3>

                <p><strong>Patient ID:</strong> {plan.patient_id}</p>
                <p><strong>Appointment ID:</strong> {plan.appointment_id}</p>
                <p><strong>Summary:</strong> {plan.summary || "No summary provided"}</p>

                <h4>Care Actions</h4>

                {plan.actions?.length ? (
                  plan.actions.map((action) => (
                    <div
                      key={action.id}
                      style={{
                        padding: "12px",
                        marginBottom: "10px",
                        borderRadius: "8px",
                        background: "#f0fdf4",
                      }}
                    >
                      <strong>{action.title}</strong>
                      <p>{action.instructions || "No instructions provided."}</p>
                      <p>
                        Status: <strong>{action.status}</strong>
                      </p>

                      {action.care_gap && (
                        <div>
                          <p>
                            Reported barrier: {action.care_gap.barrier}
                          </p>
                          <p>
                            Patient notes: {action.care_gap.patient_notes || "None"}
                          </p>
                          <p>
                            Care gap status: {action.care_gap.status}
                          </p>
                          <p>
                            Doctor response: {action.care_gap.doctor_response || "Pending"}
                          </p>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p>No care actions recorded.</p>
                )}
              </article>
            ))}
        </div>
      )}
    </div>
  )}
</section>


            {/* APPOINTMENTS SECTION */}
<section
  id="doctor-appointments"
  style={{
    display: doctorActiveSection === "doctor-appointments" ? "block" : "none",
    ...cardStyle,
  }}
>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
                marginBottom: "18px"
              }}>
                <div>
                  <h2 style={{ ...sectionTitleStyle, marginBottom: "5px" }}>
                    Patient Appointments
                  </h2>
                  <p style={{ color: "#64748b", margin: 0 }}>
                    Review requests, accept or reject them, and record consultations.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={loadDoctorDashboard}
                  disabled={doctorLoading}
                >
                  {doctorLoading ? "Refreshing..." : "Refresh"}
                </button>
              </div>
              

              <div style={{ marginBottom: "20px" }}>
                <input
                  type="text"
                  placeholder="Search by Patient ID or Patient Name..."
                  value={doctorPatientSearch}
                  onChange={(event) =>
                    setDoctorPatientSearch(event.target.value)
                  }
                  style={{
                    ...inputStyle,
                    maxWidth: "450px",
                    border: "1px solid #bbf7d0",
                  }}
                />
              </div>

              
              {doctorError && (
                <p style={{
                  color: "#b91c1c",
                  background: "#fef2f2",
                  padding: "12px",
                  borderRadius: "8px"
                }}>
                  {doctorError}
                </p>
              )}

              {doctorMessage && (
                <p style={{
                  color: "#047857",
                  background: "#ecfdf5",
                  padding: "12px",
                  borderRadius: "8px"
                }}>
                  {doctorMessage}
                </p>
              )}

              {doctorLoading && doctorAppointments.length === 0 && (
                <p>Loading appointments...</p>
              )}

              {!doctorLoading && doctorAppointments.length === 0 ? (
                <p style={{ color: "#64748b" }}>
                  No appointment requests are available yet.
                </p>
              ) : (
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
                  gap: "16px"
                }}>
                  {filteredDoctorPatients.map((patient) => (
  <div
    key={patient.patient_id}
    style={{
      border: "1px solid #bbf7d0",
      borderRadius: "14px",
      padding: "16px",
      background: "#f0fdf4",
      marginBottom: "18px",
    }}
  >
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "12px",
        marginBottom: "14px",
      }}
    >
      <div>
        <h3 style={{ margin: "0 0 5px", color: "#166534" }}>
          {patient.patient_name}
        </h3>
        <p style={{ margin: 0, color: "#475569" }}>
          Patient ID: {patient.patient_id} · {patient.appointments.length} appointment(s)
        </p>
      </div>

      <button
        type="button"
        onClick={() =>
          setSelectedDoctorPatientId(
            selectedDoctorPatientId === patient.patient_id
              ? null
              : patient.patient_id
          )
        }
        style={{
          padding: "9px 15px",
          border: 0,
          borderRadius: "8px",
          background: "#15803d",
          color: "#fff",
          cursor: "pointer",
          fontWeight: 600,
        }}
      >
        {selectedDoctorPatientId === patient.patient_id
          ? "Hide Appointments"
          : "View Patient"}
      </button>
    </div>

    {selectedDoctorPatientId === patient.patient_id && (
      <div style={{ display: "grid", gap: "16px" }}>
        {patient.appointments.map((appointment) => {
                    const appointmentForm =
                      consultationForms[appointment.id] || emptyConsultation;

                    const carePlanForm =
                      carePlanForms[appointment.id] || createEmptyCarePlan();

                    const appointmentDate = appointment.appointment_datetime
                      ? new Date(appointment.appointment_datetime).toLocaleString()
                      : "Date unavailable";

                    return (
                      <article
                        key={appointment.id}
                        style={{
                          border: "1px solid #dce8f2",
                          borderRadius: "12px",
                          padding: "18px",
                          background: "#fbfdff"
                        }}
                      >
                        <div style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "10px",
                          flexWrap: "wrap"
                        }}>
                          <h3 style={{ color: "#153b70", margin: 0 }}>
                            Appointment #{appointment.id}
                          </h3>
                          <span style={statusStyle(appointment.status)}>
                            {appointment.status}
                          </span>
                        </div>

                        <p><strong>Patient ID:</strong> {appointment.patient_id}</p>
                        <p><strong>Date & time:</strong> {appointmentDate}</p>
                        <p>
                          <strong>Reason:</strong>{" "}
                          {appointment.reason || "Not provided"}
                        </p>

                        {appointment.status === "pending" && (
                          <div style={{
                            display: "flex",
                            gap: "10px",
                            flexWrap: "wrap",
                            marginTop: "15px"
                          }}>
                            <button
                              type="button"
                              className="primary-button"
                              onClick={() =>
                                updateAppointmentStatus(appointment.id, "accepted")
                              }
                            >
                              Accept
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                updateAppointmentStatus(appointment.id, "rejected")
                              }
                              style={{
                                background: "#dc2626",
                                color: "#fff",
                                border: 0,
                                borderRadius: "8px",
                                padding: "10px 16px",
                                cursor: "pointer",
                                fontWeight: 600
                              }}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {appointment.status === "accepted" && (
  <div style={{
    marginTop: "15px",
    padding: "15px",
    border: "1px solid #bfdbfe",
    borderRadius: "10px",
    background: "#eff6ff"
  }}>
    <h4 style={{ marginTop: 0, color: "#153b70" }}>
      Live Video Consultation
    </h4>

    {doctorVideoError[appointment.id] && (
      <p style={{ color: "#dc2626" }}>
        {doctorVideoError[appointment.id]}
      </p>
    )}

    {!doctorVideoSessions[appointment.id] ? (
      <button
        type="button"
        disabled={doctorVideoLoading[appointment.id]}
        onClick={() => loadDoctorVideoSession(appointment.id)}
        style={{
          background: "#2563eb",
          color: "#fff",
          border: 0,
          padding: "10px 16px",
          borderRadius: "8px",
          cursor: "pointer"
        }}
      >
        {doctorVideoLoading[appointment.id]
          ? "Loading session..."
          : "Load Patient Video Session"}
      </button>
    ) : (
      <>
        <p>
          <strong>Session status:</strong>{" "}
          {doctorVideoSessions[appointment.id].status}
        </p>

        {doctorVideoSessions[appointment.id].status !== "ended" && (
          <>
            <button
              type="button"
              disabled={doctorVideoLoading[appointment.id]}
              onClick={() => joinDoctorVideoSession(appointment.id)}
              style={{
                background: "#2563eb",
                color: "#fff",
                border: 0,
                padding: "10px 16px",
                borderRadius: "8px",
                cursor: "pointer",
                marginRight: "10px"
              }}
            >
              {doctorVideoLoading[appointment.id]
                ? "Please wait..."
                : "Join Video Consultation"}
            </button>

            <a
              href={`https://meet.jit.si/${doctorVideoSessions[appointment.id].room_id}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#1d4ed8", fontWeight: 600 }}
            >
              Open Video Room
            </a>
          </>
        )}

        {doctorVideoSessions[appointment.id].status === "active" && (
          <button
            type="button"
            disabled={doctorVideoLoading[appointment.id]}
            onClick={() => endDoctorVideoSession(appointment.id)}
            style={{
              display: "block",
              marginTop: "12px",
              background: "#dc2626",
              color: "#fff",
              border: 0,
              padding: "10px 16px",
              borderRadius: "8px",
              cursor: "pointer"
            }}
          >
            End Consultation
          </button>
        )}
      </>
    )}
  </div>
)}
                        {appointment.status === "accepted" && (
                          <form
                            onSubmit={(event) =>
                              submitConsultation(event, appointment.id)
                            }
                            style={{
                              marginTop: "18px",
                              paddingTop: "15px",
                              borderTop: "1px solid #e1eaf1"
                            }}
                          >
                            <h4 style={{ color: "#153b70" }}>
                              Record Consultation
                            </h4>

                            <label style={{
                              display: "block",
                              fontWeight: 600,
                              marginBottom: "6px"
                            }}>
                              Diagnosis
                            </label>
                            <input
                              style={inputStyle}
                              value={appointmentForm.diagnosis}
                              onChange={(event) =>
                                updateConsultationForm(
                                  appointment.id,
                                  "diagnosis",
                                  event.target.value
                                )
                              }
                              placeholder="Enter diagnosis"
                              minLength={2}
                              maxLength={2000}
                              required
                            />

                            <label style={{
                              display: "block",
                              fontWeight: 600,
                              marginBottom: "6px"
                            }}>
                              Consultation notes
                            </label>
                            <textarea
                              style={{
                                ...inputStyle,
                                minHeight: "85px",
                                resize: "vertical"
                              }}
                              value={appointmentForm.consultation_notes}
                              onChange={(event) =>
                                updateConsultationForm(
                                  appointment.id,
                                  "consultation_notes",
                                  event.target.value
                                )
                              }
                              placeholder="Enter consultation notes"
                              minLength={5}
                              maxLength={5000}
                              required
                            />

                            <label style={{
                              display: "block",
                              fontWeight: 600,
                              marginBottom: "6px"
                            }}>
                              Treatment plan
                            </label>
                            <textarea
                              style={{
                                ...inputStyle,
                                minHeight: "85px",
                                resize: "vertical"
                              }}
                              value={appointmentForm.treatment_plan}
                              onChange={(event) =>
                                updateConsultationForm(
                                  appointment.id,
                                  "treatment_plan",
                                  event.target.value
                                )
                              }
                              placeholder="Enter treatment plan"
                              minLength={5}
                              maxLength={5000}
                              required
                            />

                            <button
                              className="primary-button"
                              type="submit"
                              disabled={consultationSubmitting === appointment.id}
                            >
                              {consultationSubmitting === appointment.id
                                ? "Saving consultation..."
                                : "Save Consultation"}
                            </button>
                          </form>
                        )}

                        {appointment.status === "completed" && (
  <div style={{ marginTop: "15px" }}>
    <p style={{
      color: "#047857",
      fontWeight: 600
    }}>
      Consultation marked as completed.
    </p>

    {createdCarePlanAppointments.includes(appointment.id) ? (
      <p style={{
        color: "#047857",
        fontWeight: 600
      }}>
        Care plan created for this appointment.
      </p>
    ) : (
      <form
        onSubmit={(event) => submitCarePlan(event, appointment.id)}
        style={{
          marginTop: "15px",
          padding: "16px",
          border: "1px solid #dce8f2",
          borderRadius: "10px",
          background: "#ffffff"
        }}
      >
        <h3 style={{ color: "#153b70", marginTop: 0 }}>
          Create Post-Consultation Care Plan
        </h3>

        <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>
          Care plan title
        </label>
        <input
          style={inputStyle}
          value={carePlanForm.title}
          onChange={(event) =>
            updateCarePlanForm(appointment.id, "title", event.target.value)
          }
          minLength={2}
          maxLength={200}
          required
        />

        <label style={{ display: "block", fontWeight: 600, margin: "12px 0 6px" }}>
          Summary
        </label>
        <textarea
          style={{
            ...inputStyle,
            minHeight: "75px",
            resize: "vertical"
          }}
          value={carePlanForm.summary}
          onChange={(event) =>
            updateCarePlanForm(appointment.id, "summary", event.target.value)
          }
          placeholder="Explain the overall care instructions"
          maxLength={5000}
        />

        <h4 style={{ color: "#153b70", marginBottom: "10px" }}>
          Care actions
        </h4>

        {carePlanForm.actions.map((action, actionIndex) => (
          <div
            key={actionIndex}
            style={{
              border: "1px solid #dce8f2",
              borderRadius: "8px",
              padding: "12px",
              marginBottom: "12px"
            }}
          >
            <strong>Action {actionIndex + 1}</strong>

            <label style={{ display: "block", fontWeight: 600, margin: "10px 0 6px" }}>
              Action type
            </label>
            <select
              style={inputStyle}
              value={action.action_type}
              onChange={(event) =>
                updateCarePlanAction(
                  appointment.id,
                  actionIndex,
                  "action_type",
                  event.target.value
                )
              }
            >
              <option value="medication">Medication</option>
              <option value="test">Medical test</option>
              <option value="follow_up">Follow-up</option>
              <option value="other">Other</option>
            </select>

            <label style={{ display: "block", fontWeight: 600, margin: "10px 0 6px" }}>
              Action title
            </label>
            <input
              style={inputStyle}
              value={action.title}
              onChange={(event) =>
                updateCarePlanAction(
                  appointment.id,
                  actionIndex,
                  "title",
                  event.target.value
                )
              }
              placeholder="e.g. Take prescribed medicine"
              minLength={2}
              maxLength={200}
              required
            />

            <label style={{ display: "block", fontWeight: 600, margin: "10px 0 6px" }}>
              Instructions
            </label>
            <textarea
              style={{
                ...inputStyle,
                minHeight: "65px",
                resize: "vertical"
              }}
              value={action.instructions}
              onChange={(event) =>
                updateCarePlanAction(
                  appointment.id,
                  actionIndex,
                  "instructions",
                  event.target.value
                )
              }
              placeholder="Enter instructions for the patient"
              maxLength={3000}
            />

            <label style={{ display: "block", fontWeight: 600, margin: "10px 0 6px" }}>
              Due date and time (optional)
            </label>
            <input
              type="datetime-local"
              style={inputStyle}
              value={action.due_date}
              onChange={(event) =>
                updateCarePlanAction(
                  appointment.id,
                  actionIndex,
                  "due_date",
                  event.target.value
                )
              }
            />

            {carePlanForm.actions.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  removeCarePlanAction(appointment.id, actionIndex)
                }
                style={{
                  marginTop: "10px",
                  padding: "7px 12px",
                  border: "1px solid #dc2626",
                  borderRadius: "6px",
                  background: "#fff",
                  color: "#b91c1c",
                  cursor: "pointer"
                }}
              >
                Remove action
              </button>
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={() => addCarePlanAction(appointment.id)}
          disabled={carePlanForm.actions.length >= 30}
          style={{
            marginBottom: "12px",
            padding: "9px 14px",
            border: "1px solid #2563eb",
            borderRadius: "6px",
            background: "#fff",
            color: "#2563eb",
            cursor: "pointer"
          }}
        >
          + Add care action
        </button>

        <button
          className="primary-button"
          type="submit"
          disabled={carePlanSubmitting === appointment.id}
        >
          {carePlanSubmitting === appointment.id
            ? "Creating care plan..."
            : "Save Care Plan"}
        </button>
      </form>
    )}
  </div>
)}

                        {(appointment.status === "accepted" ||
                          appointment.status === "completed") && (
                          <div style={{
                            marginTop: "18px",
                            padding: "15px",
                            border: "1px solid #dce8f2",
                            borderRadius: "10px",
                            background: "#ffffff"
                          }}>
                            <h4 style={{ color: "#153b70", marginTop: 0 }}>
                              Patient Medical Records
                            </h4>

                            <button
                              type="button"
                              onClick={() =>
                                loadDoctorPatientRecords(appointment.patient_id)
                              }
                              disabled={!!doctorRecordsLoading[appointment.patient_id]}
                              className="primary-button"
                            >
                              {doctorRecordsLoading[appointment.patient_id]
                                ? "Loading records..."
                                : "View Medical Records"}
                            </button>

                            {doctorRecordsError[appointment.patient_id] && (
                              <p style={{ color: "#b91c1c" }}>
                                {doctorRecordsError[appointment.patient_id]}
                              </p>
                            )}

                            {Object.prototype.hasOwnProperty.call(
                              doctorPatientRecords,
                              appointment.patient_id
                            ) && (
                              <div style={{ marginTop: "12px" }}>
                                {doctorPatientRecords[appointment.patient_id].length === 0 ? (
                                  <p style={{ color: "#64748b" }}>
                                    No medical records uploaded by this patient yet.
                                  </p>
                                ) : (
                                  doctorPatientRecords[appointment.patient_id].map((record) => (
                                    <div
                                      key={record.id}
                                      style={{
                                        padding: "12px",
                                        marginTop: "8px",
                                        border: "1px solid #e2e8f0",
                                        borderRadius: "8px"
                                      }}
                                    >
                                      <strong>{record.title}</strong>
                                      <p style={{ margin: "5px 0", color: "#64748b" }}>
                                        Type: {record.record_type.replaceAll("_", " ")}
                                      </p>
                                      <p style={{ margin: "5px 0", color: "#64748b" }}>
                                        File: {record.original_filename}
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          downloadDoctorMedicalRecord(
                                            record.id,
                                            record.original_filename
                                          )
                                        }
                                        style={{
                                          marginTop: "6px",
                                          padding: "8px 12px",
                                          border: 0,
                                          borderRadius: "6px",
                                          background: "#0f766e",
                                          color: "#fff",
                                          cursor: "pointer",
                                          fontWeight: 600
                                        }}
                                      >
                                        Download Record
                                      </button>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        )}

                                                {appointment.status === "rejected" && (
                          <p style={{ marginTop: "15px", color: "#b91c1c" }}>
                            This appointment request was rejected.
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
               </div>
      )}
            </section>

            {/* DOCTOR NOTIFICATIONS SECTION */}
           <section
  id="doctor-notifications"
  style={{
    display: doctorActiveSection === "doctor-notifications" ? "block" : "none",
    ...cardStyle,
    marginTop: "25px",
  }}
>
              <h2 style={sectionTitleStyle}>Notifications</h2>

              <p style={{ color: "#64748b" }}>
                Unread notifications:{" "}
                {doctorNotifications.filter((item) => !item.is_read).length}
              </p>

              {doctorNotifications.length === 0 ? (
                <p style={{ color: "#64748b" }}>
                  No notifications available yet.
                </p>
              ) : (
                <div style={{ display: "grid", gap: "12px" }}>
                  {doctorNotifications.map((notification) => (
                    <article
                      key={notification.id}
                      style={{
                        padding: "16px",
                        border: "1px solid #dce8f2",
                        borderRadius: "10px",
                        background: notification.is_read ? "#ffffff" : "#eff6ff"
                      }}
                    >
                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "8px"
                      }}>
                        <strong>{notification.title}</strong>
                        <span style={{
                          color: notification.is_read ? "#64748b" : "#2563eb",
                          fontSize: "13px",
                          fontWeight: 600
                        }}>
                          {notification.is_read ? "Read" : "Unread"}
                        </span>
                      </div>

                      <p style={{ margin: "8px 0", color: "#475569" }}>
                        {notification.message}
                      </p>

                      <p style={{ color: "#64748b", fontSize: "13px" }}>
                        {new Date(notification.created_at).toLocaleString()}
                      </p>

                      {!notification.is_read && (
                        <button
                          type="button"
                          className="primary-button"
                          onClick={() =>
                            markDoctorNotificationRead(notification.id)
                          }
                        >
                          Mark as Read
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
                </section>
          </>
        )}
   </main>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="navbar">
        <div className="logo">CARELOOP <span>360°</span></div>
        <nav>
          <a href="#home">Home</a>
          <a href="#portals">Portals</a>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <span className="tagline">SMARTER HEALTHCARE. BETTER TOMORROW.</span>
            <h1>Your Health Journey,<span> Connected.</span></h1>
            <p>
              Connect patients, doctors and healthcare administrators
              through one intelligent healthcare continuity platform.
            </p>
            <div className="hero-actions">
              <a className="primary-button" href="#portals">Get Started</a>
            </div>
            <div className="stats">
              <div><h2>360°</h2><p>Connected Care</p></div>
              <div><h2>AI</h2><p>Care Intelligence</p></div>
              <div><h2>24/7</h2><p>Health Support</p></div>
            </div>
          </div>

          <div className="hero-card">
            <div className="medical-icon">✚</div>
            <h2>Healthcare Without Gaps</h2>
            <p>Your complete healthcare journey in one connected platform.</p>
            <div className="care-item">✓ Consultation Tracking</div>
            <div className="care-item">✓ Medication Monitoring</div>
            <div className="care-item">✓ Smart Follow-up Alerts</div>
            <div className="care-item">✓ AI Care Gap Detection</div>
          </div>
        </section>

        <section className="login-section" id="portals">
          <span className="tagline">SECURE ACCESS</span>
          <h2>Choose Your Portal</h2>
          <p>Select your role to continue.</p>

          <div className="role-selector">
            {["patient", "doctor", "admin"].map((item) => (
              <button
                key={item}
                className={role === item ? "role active" : "role"}
                onClick={() => selectRole(item)}
              >
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </button>
            ))}
          </div>

          <div className="selected-role">
            <h3>
              {role.charAt(0).toUpperCase() + role.slice(1)}{" "}
              {mode === "login" ? "Login" : "Registration"}
            </h3>

            <form onSubmit={forgotPasswordMode ? handleForgotPasswordSubmit : handleSubmit}>
              {mode === "register" && (
                <input
                  name="full_name"
                  placeholder="Full name"
                  value={form.full_name}
                  onChange={updateField}
                  required
                />
              )}

              <input
                type="email"
                name="email"
                placeholder="Email address"
                value={form.email}
                onChange={updateField}
                required
              />

              
{forgotPasswordMode ? (
  <>
    {resetStep === "verify" && (
      <input
        type="text"
        inputMode="numeric"
        placeholder="Enter 6-digit email OTP"
        value={resetOtp}
        onChange={(event) =>
          setResetOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
        }
        maxLength={6}
        required
      />
    )}

    {resetStep === "password" && (
      <>
        <input
          type="password"
          placeholder="New password (minimum 8 characters)"
          value={resetNewPassword}
          onChange={(event) => setResetNewPassword(event.target.value)}
          minLength={8}
          required
        />

        <input
          type="password"
          placeholder="Confirm new password"
          value={resetConfirmPassword}
          onChange={(event) => setResetConfirmPassword(event.target.value)}
          minLength={8}
          required
        />
      </>
    )}
  </>
) : (
  <input
    type="password"
    name="password"
    placeholder="Password"
    value={form.password}
    onChange={updateField}
    required
  />
)}


              {role === "doctor" && mode === "register" && (
                <>
                  <input
                    name="specialization"
                    placeholder="Specialization"
                    value={form.specialization}
                    onChange={updateField}
                    required
                  />
                  <input
                    name="qualification"
                    placeholder="Qualification"
                    value={form.qualification}
                    onChange={updateField}
                    required
                  />
                  <input
                    name="hospital_name"
                    placeholder="Hospital or clinic name"
                    value={form.hospital_name}
                    onChange={updateField}
                    required
                  />
                  <input
  name="clinic_address"
  placeholder="Full clinic / hospital address"
  value={form.clinic_address}
  onChange={updateField}
  required
/>

<div style={{ position: "relative" }}>
  <input
    name="location_name"
    placeholder="Area, city or PIN code"
    value={form.location_name}
    onChange={(event) => {
      updateField(event);
      setDoctorLocationSelected(false);
      setForm((previous) => ({
        ...previous,
        latitude: "",
        longitude: "",
      }));
    }}
    autoComplete="off"
    required
  />

  {doctorLocationLoading && (
    <p>Searching locations...</p>
  )}

  {doctorLocationSuggestions.length > 0 && (
    <div className="location-suggestions">
      {doctorLocationSuggestions.map((suggestion, index) => (
        <button
          key={`${suggestion.latitude}-${suggestion.longitude}-${index}`}
          type="button"
          onClick={() => {
            setForm((previous) => ({
              ...previous,
              location_name: suggestion.location_name,
              latitude: suggestion.latitude,
              longitude: suggestion.longitude,
            }));
            setDoctorLocationSelected(true);
            setDoctorLocationSuggestions([]);
          }}
        >
          {suggestion.location_name}
        </button>
      ))}
    </div>
  )}
</div>
                  <input
                    name="experience_years"
                    type="number"
                    min="0"
                    max="70"
                    placeholder="Experience in years"
                    value={form.experience_years}
                    onChange={updateField}
                    required
                  />
                  <input
                    name="phone"
                    placeholder="Phone number"
                    value={form.phone}
                    onChange={updateField}
                    required
                  />
                </>
              )}

              {mode === "register" && otpStep && (
                <input
                  type="text"
                  inputMode="numeric"
                  name="otp"
                  placeholder="Enter 6-digit email OTP"
                  value={otp}
                  onChange={(event) =>
                    setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  maxLength={6}
                  required
                />
              )}
{mode === "register" && otpStep && (
  <div style={{ marginTop: "10px", marginBottom: "15px" }}>
    {otpSecondsLeft > 0 ? (
      <p style={{ color: "#0f766e", fontWeight: "600" }}>
        OTP expires in{" "}
        {String(Math.floor(otpSecondsLeft / 60)).padStart(2, "0")}:
        {String(otpSecondsLeft % 60).padStart(2, "0")}
      </p>
    ) : (
      <p style={{ color: "#dc2626", fontWeight: "600" }}>
        OTP expired. Please request a new OTP.
      </p>
    )}

    <button
      type="button"
      onClick={handleResendOTP}
      disabled={loading || otpSecondsLeft > 0}
      className="secondary-button"
    >
      {loading ? "Please wait..." : "Resend OTP"}
    </button>
  </div>
)}
             
<button className="primary-button" type="submit" disabled={loading}>
  {loading
    ? "Please wait..."
    : forgotPasswordMode
      ? resetStep === "request"
        ? "Send verification code"
        : resetStep === "verify"
          ? "Verify OTP"
          : "Reset Password"
      : mode === "login"
        ? "Login"
        : otpStep
          ? "Verify OTP & Register"
          : "Send verification code"}
</button>
            </form>

{role !== "admin" && mode === "login" && !forgotPasswordMode && (
  <p>
    <button
      type="button"
      onClick={() => {
        setForgotPasswordMode(true);
        setResetStep("request");
        setResetOtp("");
        setResetVerificationToken("");
        setResetNewPassword("");
        setResetConfirmPassword("");
        setMessage("");
      }}
    >
      Forgot Password?
    </button>
  </p>
)}
{forgotPasswordMode && (
  <p>
    <button
      type="button"
      onClick={() => {
        setForgotPasswordMode(false);
        setResetStep("request");
        setResetOtp("");
        setResetVerificationToken("");
        setResetNewPassword("");
        setResetConfirmPassword("");
        setMessage("");
      }}
    >
      Back to Login
    </button>
  </p>
)}

            {role !== "admin" && (
              <p>
                {mode === "login"
                  ? "Don't have an account? "
                  : "Already registered? "}
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setMode(mode === "login" ? "register" : "login");
                    setMessage("");
                  }}
                >
                  {mode === "login" ? "Register here" : "Login here"}
                </button>
              </p>
            )}

            {message && <p className="status-message">{message}</p>}
          </div>
        </section>
      </main>

      <footer>
        <div className="logo">CARELOOP <span>360°</span></div>
        <p>Connecting Every Step of Your Healthcare Journey.</p>
        <p>© 2026 CARELOOP 360. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default App;

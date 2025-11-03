import express from "express";
import Student from "../models/Student.js";
import Course from "../models/Course.js";
import Instructor from "../models/Instructor.js";

const router = express.Router();

/* ===============================
   ✅ REGISTER A NEW STUDENT
================================ */
router.post("/register", async (req, res) => {
  try {
    const { firstName, lastName, idNumber, email, password } = req.body;

    if (!firstName || !lastName || !idNumber || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const existingStudent = await Student.findOne({
      $or: [{ email }, { idNumber }],
    });

    if (existingStudent) {
      return res.status(400).json({ message: "Email or ID already registered" });
    }

    const newStudent = new Student({
      firstName,
      lastName,
      idNumber,
      email,
      password,
    });

    await newStudent.save();
    res.status(201).json({ message: "Registration successful" });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

/* ===============================
   ✅ LOGIN STUDENT
================================ */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const student = await Student.findOne({ email });
    if (!student) {
      return res.status(404).json({ message: "Account not found" });
    }

    if (student.password !== password) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    res.json({
      message: "Login successful",
      student: {
        _id: student._id,
        firstName: student.firstName,
        lastName: student.lastName,
        idNumber: student.idNumber,
        email: student.email,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

/* ===============================
   ✅ GET ALL COURSES
================================ */
router.get("/courses", async (req, res) => {
  try {
    const courses = await Course.find().populate("instructors", "firstName lastName email");
    res.json(courses);
  } catch (err) {
    res.status(500).json({ message: "Failed to load courses", error: err.message });
  }
});

/* ===============================
   ✅ REGISTER SELECTED COURSES
================================ */
router.post("/register-courses", async (req, res) => {
  try {
    const { studentId, selectedCourses } = req.body;

    if (!studentId || !selectedCourses?.length) {
      return res.status(400).json({ message: "Student ID and courses are required" });
    }

    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ message: "Student not found" });

    for (const { courseId, lecturerId } of selectedCourses) {
      const course = await Course.findById(courseId);
      if (!course) continue;

      // Prevent duplicates
      const alreadyRegistered = student.registeredCourses.some(
        (rc) => rc.courseId.toString() === courseId.toString()
      );
      if (alreadyRegistered) continue;

      // Add to course’s enrolled list
      if (!course.enrolledStudents.includes(studentId)) {
        course.enrolledStudents.push(studentId);
        await course.save();
      }

      // ✅ Push new course with "Active" status
      student.registeredCourses.push({
        courseId,
        lecturerId,
        status: "Active",
        registrationDate: new Date(),
      });
    }

    await student.save();
    res.json({ message: "Courses registered successfully" });
  } catch (err) {
    console.error("❌ Error registering courses:", err);
    res.status(500).json({ message: "Failed to register courses", error: err.message });
  }
});

/* ===============================
   ✅ VIEW REGISTERED COURSES
================================ */
router.get("/:id/my-courses", async (req, res) => {
  try {
    const student = await Student.findById(req.params.id)
      .populate({
        path: "registeredCourses.courseId",
        select: "title code",
      })
      .populate({
        path: "registeredCourses.lecturerId",
        select: "firstName lastName email",
      });

    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    const formattedCourses = student.registeredCourses.map((rc) => ({
      courseId: rc.courseId?._id,
      courseTitle: rc.courseId?.title,
      courseCode: rc.courseId?.code,
      lecturerName: rc.lecturerId
        ? `${rc.lecturerId.firstName} ${rc.lecturerId.lastName}`
        : "N/A",
      status: rc.status || "Active",
      registrationDate: rc.registrationDate,
    }));

    res.json({ registeredCourses: formattedCourses });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch courses", error: err.message });
  }
});

/* ===============================
   ✅ DROP A COURSE
================================ */
router.put("/:id/drop-course", async (req, res) => {
  try {
    const { id } = req.params;
    const { courseId } = req.body;

    const student = await Student.findById(id);
    if (!student) return res.status(404).json({ message: "Student not found" });

    const courseIndex = student.registeredCourses.findIndex(
      (rc) => rc.courseId.toString() === courseId
    );

    if (courseIndex === -1) {
      return res.status(404).json({ message: "Course not found for this student" });
    }

    // ✅ Update status instead of deleting
    student.registeredCourses[courseIndex].status = "Dropped";
    await student.save();

    res.json({ message: "Course dropped successfully" });
  } catch (err) {
    console.error("❌ Error dropping course:", err);
    res.status(500).json({ message: "Failed to drop course", error: err.message });
  }
});

export default router;

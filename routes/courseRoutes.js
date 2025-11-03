// courseRoutes.js
import express from "express";
import Student from "../models/Student.js";
import Course from "../models/Course.js";
import Instructor from "../models/Instructor.js";
import mongoose from "mongoose";

console.log("✅ courseRoutes.js loaded");

const router = express.Router();

// GET all courses - Updated for instructors array
router.get("/all-courses", async (req, res) => {
  try {
    console.log("🔍 Fetching courses from database...");

    // Updated to populate the instructors array
    const courses = await Course.find().populate("instructors", "firstName lastName email");
    
    console.log(`✅ Found ${courses.length} courses`);
    
    if (courses.length === 0) {
      return res.status(200).json({ message: "No courses found" });
    }

    res.json(courses);
  } catch (error) {
    console.error("❌ Error in /all-courses:", error);
    res.status(500).json({ 
      message: "Failed to fetch courses",
      error: error.message 
    });
  }
});

// POST register courses - Updated for instructors array
router.post("/register-courses", async (req, res) => {
  try {
    const { studentId, selectedCourses } = req.body;

    console.log("📝 Registration request:", { studentId, selectedCourses });

    // Validate input
    if (!studentId || !selectedCourses || !Array.isArray(selectedCourses)) {
      return res.status(400).json({ message: "Invalid request data" });
    }

    // Validate student exists
    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    // Filter out any invalid course selections
    const validSelectedCourses = selectedCourses.filter(reg => 
      reg.courseId && reg.lecturerId && 
      reg.courseId.trim() !== '' && reg.lecturerId.trim() !== ''
    );

    console.log(`✅ Valid courses: ${validSelectedCourses.length}`);

    if (validSelectedCourses.length === 0) {
      return res.status(400).json({ message: "Please select at least one valid course and lecturer" });
    }

    // Limit to 5 courses max
    if (validSelectedCourses.length > 5) {
      return res.status(400).json({ message: "You can only register up to 5 courses" });
    }

    // Check for unique lecturers with null safety
    const lecturerIds = validSelectedCourses
      .map(c => c.lecturerId ? c.lecturerId.toString().trim() : null)
      .filter(id => id !== null && id !== '');

    console.log("🔍 Lecturer IDs being checked:", lecturerIds);

    if (lecturerIds.length === 0) {
      return res.status(400).json({ message: "No valid lecturer IDs found" });
    }

    const uniqueLecturerIds = new Set(lecturerIds);
    if (uniqueLecturerIds.size !== lecturerIds.length) {
      console.log("❌ Duplicate lecturers found");
      return res.status(400).json({ message: "Each course must have a different lecturer" });
    }

    console.log("✅ All lecturers are unique");

    // Register the student for each course
    const successfullyRegistered = [];

    for (const reg of validSelectedCourses) {
      try {
        const course = await Course.findById(reg.courseId);
        if (!course) {
          console.log(`❌ Course ${reg.courseId} not found`);
          continue;
        }

        // NEW: Check if the selected lecturer is actually assigned to this course
        const instructor = await Instructor.findById(reg.lecturerId);
        if (!instructor) {
          console.log(`❌ Instructor ${reg.lecturerId} not found`);
          continue;
        }

        // Check if this instructor is assigned to the course
        const isInstructorAssigned = course.instructors.some(
          instId => instId && instId.toString() === reg.lecturerId.toString()
        );

        if (!isInstructorAssigned) {
          console.log(`❌ Instructor ${instructor.firstName} ${instructor.lastName} is not assigned to course ${course.title}`);
          continue;
        }

        console.log(`✅ Processing: ${course.title} with ${instructor.firstName} ${instructor.lastName}`);

        // Add student to course if not already enrolled
        if (!course.enrolledStudents.includes(student._id)) {
          course.enrolledStudents.push(student._id);
          await course.save();
          console.log(`✅ Added student to course: ${course.title}`);
        }

        // Check if student is already registered for this course
        const alreadyRegistered = student.registeredCourses.some(c => {
          if (!c.courseId || !reg.courseId) return false;
          return c.courseId.toString().trim() === reg.courseId.toString().trim();
        });


        if (!alreadyRegistered) {
          student.registeredCourses.push({
            courseId: reg.courseId,
            lecturerId: reg.lecturerId,
            registrationDate: new Date()
          });
          successfullyRegistered.push({
            course: course.title,
            instructor: `${instructor.firstName} ${instructor.lastName}`
          });
          console.log(`✅ Registered student for course: ${course.title}`);
        } else {
          console.log(`ℹ️ Student already registered for: ${course.title}`);
        }

      } catch (courseError) {
        console.error(`❌ Error processing course ${reg.courseId}:`, courseError);
      }
    }

    if (successfullyRegistered.length === 0) {
      return res.status(400).json({ message: "No courses were successfully registered" });
    }

    await student.save();
    console.log("✅ Registration completed successfully");

    res.status(200).json({ 
      message: `Registration successful! Registered for ${successfullyRegistered.length} course(s).`,
      registeredCourses: successfullyRegistered,
      registeredCount: successfullyRegistered.length
    });
  } catch (error) {
    console.error("❌ Error in /register-courses:", error);
    res.status(500).json({ 
      message: "Server error during registration",
      error: error.message 
    });
  }
});

// Debug route to check course-instructor relationships
router.get("/debug-courses-instructors", async (req, res) => {
  try {
    const courses = await Course.find().populate("instructors", "firstName lastName email");
    
    const courseData = courses.map(course => ({
      id: course._id,
      code: course.code,
      title: course.title,
      instructors: course.instructors.map(inst => ({
        id: inst._id,
        name: `${inst.firstName} ${inst.lastName}`,
        email: inst.email
      })),
      instructorCount: course.instructors.length
    }));

    res.json({
      totalCourses: courses.length,
      coursesWithInstructors: courses.filter(c => c.instructors.length > 0).length,
      coursesWithoutInstructors: courses.filter(c => c.instructors.length === 0).length,
      courses: courseData
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ✅ Get course by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid course ID" });
    }

    const course = await Course.findById(id)
      .populate("instructors", "firstName lastName email")
      .populate("enrolledStudents", "firstName lastName email idNumber");

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    res.json(course);
  } catch (error) {
    console.error("❌ Error fetching course:", error);
    res.status(500).json({ 
      message: "Failed to fetch course",
      error: error.message 
    });
  }
});

// ✅ Get students enrolled in a specific course
router.get("/:id/enrolled-students", async (req, res) => {
  try {
    const { id } = req.params;


    // Validate ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid course ID" });
    }

    // Find course and populate enrolled students
    const course = await Course.findById(id)
      .populate("enrolledStudents", "firstName lastName email idNumber");

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }
    
    // Return the populated students array
    return res.status(200).json(course.enrolledStudents || []);
  } catch (error) {
    console.error("❌ Error fetching enrolled students:", error);
    return res.status(500).json({ 
      message: "Server error while fetching students",
      error: error.message 
    });
  }
});

// ✅ Debug route to check course enrollment (for testing)
router.get("/:id/debug-enrollment", async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid course ID" });
    }

    const course = await Course.findById(id)
      .populate("enrolledStudents", "firstName lastName email idNumber")
      .populate("instructors", "firstName lastName email");

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    const debugInfo = {
      course: {
        id: course._id,
        code: course.code,
        title: course.title,
        enrolledStudentsCount: course.enrolledStudents.length,
        instructorsCount: course.instructors.length,
        instructors: course.instructors
      },
      enrolledStudents: course.enrolledStudents,
      rawEnrolledStudentIds: course.enrolledStudents.map(s => s._id)
    };

    
    res.json(debugInfo);
  } catch (error) {
    console.error("❌ Error in debug enrollment:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
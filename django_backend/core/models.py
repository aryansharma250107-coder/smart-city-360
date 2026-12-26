"""
SmartCity360 — Normalized Django ORM / MySQL Models Blueprint.
Mirrors the live Drizzle PostgreSQL schema in /src/db/schema.ts.
"""
from django.contrib.auth.models import AbstractUser
from django.db import models


class Role(models.TextChoices):
    SUPER_ADMIN = "super_admin", "Super Administrator"
    COMMISSIONER = "commissioner", "Municipal Commissioner"
    DEPT_ADMIN = "dept_admin", "Department Administrator"
    DEPT_OFFICER = "dept_officer", "Department Officer"
    FIELD_WORKER = "field_worker", "Field Worker"
    CITIZEN = "citizen", "Citizen"
    EMERGENCY_OFFICER = "emergency_officer", "Emergency Response Officer"


class Department(models.Model):
    code = models.CharField(max_length=12, unique=True, db_index=True)
    name = models.CharField(max_length=120, unique=True)
    category = models.CharField(max_length=60)
    head_officer = models.CharField(max_length=120)
    contact_email = models.EmailField()
    contact_phone = models.CharField(max_length=40)
    office_address = models.CharField(max_length=255)
    lat = models.FloatField()
    lng = models.FloatField()
    sla_hours = models.PositiveIntegerField(default=48)
    description = models.TextField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)


class CustomUser(AbstractUser):
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=32, choices=Role.choices, default=Role.CITIZEN, db_index=True)
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL)
    phone = models.CharField(max_length=40, blank=True)
    ward = models.CharField(max_length=100, default="Ward 1 - Central")
    id_verified = models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]


class ComplaintCategory(models.Model):
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name="categories")
    name = models.CharField(max_length=120, unique=True)
    default_priority = models.CharField(max_length=20, default="medium")
    sla_hours = models.PositiveIntegerField(default=48)
    description = models.TextField()


class Complaint(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        VERIFIED = "verified", "Verified"
        ASSIGNED = "assigned", "Assigned"
        IN_PROGRESS = "in_progress", "In Progress"
        RESOLVED = "resolved", "Resolved"
        CITIZEN_FEEDBACK = "citizen_feedback", "Citizen Feedback"
        CLOSED = "closed", "Closed"

    tracking_id = models.CharField(max_length=32, unique=True, db_index=True)
    title = models.CharField(max_length=180)
    description = models.TextField()
    category = models.ForeignKey(ComplaintCategory, on_delete=models.PROTECT)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, db_index=True)
    citizen = models.ForeignKey(CustomUser, null=True, blank=True, on_delete=models.SET_NULL)
    priority = models.CharField(max_length=20, default="medium")
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.SUBMITTED, db_index=True)
    ward = models.CharField(max_length=100, db_index=True)
    address = models.CharField(max_length=300)
    lat = models.FloatField()
    lng = models.FloatField()
    escalated = models.BooleanField(default=False)
    resolution_notes = models.TextField(blank=True)
    citizen_rating = models.PositiveSmallIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class AuditLog(models.Model):
    actor_email = models.EmailField()
    actor_role = models.CharField(max_length=32)
    action = models.CharField(max_length=80)
    module = models.CharField(max_length=60)
    entity_ref = models.CharField(max_length=64, blank=True)
    details = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

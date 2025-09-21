from rest_framework import serializers
from django.contrib.auth import authenticate
from .models import User, Project, UserActivity


class UserRegistrationSerializer(serializers.ModelSerializer):
    """Serializer for user registration"""
    
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    
    class Meta:
        model = User
        fields = ('email', 'username', 'first_name', 'last_name', 'password', 'password_confirm', 
                 'role', 'phone_number', 'department')
    
    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError("Passwords don't match")
        return attrs
    
    def create(self, validated_data):
        validated_data.pop('password_confirm')
        user = User.objects.create_user(**validated_data)
        return user


class UserLoginSerializer(serializers.Serializer):
    """Serializer for user login"""
    
    email = serializers.EmailField()
    password = serializers.CharField()
    
    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')
        
        if email and password:
            user = authenticate(username=email, password=password)
            if not user:
                raise serializers.ValidationError('Invalid credentials')
            if not user.is_active:
                raise serializers.ValidationError('User account is disabled')
            attrs['user'] = user
        else:
            raise serializers.ValidationError('Must include email and password')
        
        return attrs


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user details"""
    
    full_name = serializers.ReadOnlyField()
    is_scrum_master = serializers.ReadOnlyField()
    is_employee = serializers.ReadOnlyField()
    
    class Meta:
        model = User
        fields = ('id', 'email', 'username', 'first_name', 'last_name', 'full_name',
                 'role', 'phone_number', 'department', 'profile_picture', 'is_active',
                 'is_scrum_master', 'is_employee', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')


class UserUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating user profile"""
    
    class Meta:
        model = User
        fields = ('first_name', 'last_name', 'phone_number', 'department', 'profile_picture')
    
    def update(self, instance, validated_data):
        # Handle profile picture upload
        if 'profile_picture' in validated_data:
            if instance.profile_picture:
                instance.profile_picture.delete(save=False)
        return super().update(instance, validated_data)


class ProjectSerializer(serializers.ModelSerializer):
    """Serializer for projects"""
    
    scrum_master_name = serializers.CharField(source='scrum_master.full_name', read_only=True)
    team_members_count = serializers.SerializerMethodField()
    tasks_count = serializers.SerializerMethodField()
    completed_tasks_count = serializers.SerializerMethodField()
    in_progress_tasks_count = serializers.SerializerMethodField()
    todo_tasks_count = serializers.SerializerMethodField()
    review_tasks_count = serializers.SerializerMethodField()
    completion_percentage = serializers.SerializerMethodField()
    is_overdue = serializers.SerializerMethodField()
    days_remaining = serializers.SerializerMethodField()
    team_members_details = serializers.SerializerMethodField()
    
    class Meta:
        model = Project
        fields = ('id', 'name', 'description', 'scrum_master', 'scrum_master_name',
                 'team_members', 'team_members_details', 'team_members_count', 
                 'status', 'priority', 'start_date', 'end_date', 'budget', 'client_name',
                 'tasks_count', 'completed_tasks_count', 'in_progress_tasks_count',
                 'todo_tasks_count', 'review_tasks_count', 'completion_percentage',
                 'is_overdue', 'days_remaining', 'is_active', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')
    
    def get_team_members_count(self, obj):
        return obj.get_team_members_count()
    
    def get_tasks_count(self, obj):
        return obj.get_tasks_count()
    
    def get_completed_tasks_count(self, obj):
        return obj.get_completed_tasks_count()
    
    def get_in_progress_tasks_count(self, obj):
        return obj.get_in_progress_tasks_count()
    
    def get_todo_tasks_count(self, obj):
        return obj.get_todo_tasks_count()
    
    def get_review_tasks_count(self, obj):
        return obj.get_review_tasks_count()
    
    def get_completion_percentage(self, obj):
        return obj.get_completion_percentage()
    
    def get_is_overdue(self, obj):
        return obj.is_overdue()
    
    def get_days_remaining(self, obj):
        return obj.get_days_remaining()
    
    def get_team_members_details(self, obj):
        return [{'id': member.id, 'name': member.full_name, 'email': member.email} 
                for member in obj.team_members.all()]


class ProjectCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating projects"""
    
    class Meta:
        model = Project
        fields = ('id', 'name', 'description', 'team_members', 'status', 'priority', 
                 'start_date', 'end_date', 'budget', 'client_name')
        read_only_fields = ('id',)
    
    def create(self, validated_data):
        team_members = validated_data.pop('team_members', [])
        
        # Convert date objects to proper format if needed
        if 'start_date' in validated_data and validated_data['start_date']:
            if hasattr(validated_data['start_date'], 'date'):
                validated_data['start_date'] = validated_data['start_date'].date()
        
        if 'end_date' in validated_data and validated_data['end_date']:
            if hasattr(validated_data['end_date'], 'date'):
                validated_data['end_date'] = validated_data['end_date'].date()
        
        project = Project.objects.create(**validated_data)
        project.team_members.set(team_members)
        return project


class ProjectUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating projects"""
    
    class Meta:
        model = Project
        fields = ('name', 'description', 'team_members', 'status', 'priority', 
                 'start_date', 'end_date', 'budget', 'client_name', 'is_active')
    
    def update(self, instance, validated_data):
        team_members = validated_data.pop('team_members', None)
        project = super().update(instance, validated_data)
        if team_members is not None:
            project.team_members.set(team_members)
        return project


class UserActivitySerializer(serializers.ModelSerializer):
    """Serializer for user activities"""
    
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    
    class Meta:
        model = UserActivity
        fields = ('id', 'user', 'user_name', 'activity_type', 'description', 
                 'metadata', 'timestamp')
        read_only_fields = ('id', 'timestamp')

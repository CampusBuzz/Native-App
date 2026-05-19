import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { Card, Button, Avatar, Chip, ActivityIndicator } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '@/services/api.client';

interface JobListing {
  id: string;
  roleTitle: string;
  compensation: string;
  requirements: string[];
  applicantCount: number;
}

interface ProjectJob {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  author: {
    fullName: string;
    avatarUrl: string | null;
  };
  jobListing: JobListing;
}

export default function ProjectShowcaseScreen() {
  const [listings, setListings] = useState<ProjectJob[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const [selectedJob, setSelectedJob] = useState<ProjectJob | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [resumeUrl, setResumeUrl] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchJobListings = async (refresh: boolean = false) => {
    try {
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      const response = await apiClient.get('/projects');
      const { listings: data } = response.data as { listings: ProjectJob[] };
      setListings(data);
    } catch (error) {
      console.error('Failed to load project roles:', error);
      Alert.alert('Error', 'Failed to retrieve opportunities.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchJobListings();
  }, []);

  const handleOpenApplyModal = (job: ProjectJob) => {
    setSelectedJob(job);
    setIsModalVisible(true);
  };

  const handleCloseModal = () => {
    setSelectedJob(null);
    setIsModalVisible(false);
    setResumeUrl('');
    setCoverLetter('');
  };

  const handleSubmitApplication = async () => {
    if (!selectedJob) return;

    if (!resumeUrl.trim()) {
      Alert.alert('Validation Error', 'A link to your resume or portfolio is required.');
      return;
    }

    try {
      setSubmitting(true);
      await apiClient.post(`/projects/${selectedJob.jobListing.id}/apply`, {
        resumeUrl: resumeUrl.trim(),
        coverLetter: coverLetter.trim(),
      });

      Alert.alert('Success!', `Your application for ${selectedJob.jobListing.roleTitle} has been submitted.`);
      handleCloseModal();
      fetchJobListings(true);
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'An unexpected error occurred.';
      Alert.alert('Application Failed', errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const renderHorizontalProjectCard = ({ item }: { item: ProjectJob }) => {
    const initials = item.author.fullName.substring(0, 2).toUpperCase();

    return (
      <Card style={styles.projectCard}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <View style={styles.authorRow}>
              <Avatar.Text label={initials} size={36} style={styles.avatar} />
              <View style={styles.authorDetails}>
                <Text style={styles.authorName}>{item.author.fullName}</Text>
                <Text style={styles.timeText}>
                  {new Date(item.createdAt).toLocaleDateString()}
                </Text>
              </View>
            </View>
            <Chip style={styles.compensationChip} textStyle={styles.compensationText}>
              {item.jobListing.compensation}
            </Chip>
          </View>

          <Text style={styles.projectTitle}>{item.title}</Text>
          <Text style={styles.roleTitle}>{item.jobListing.roleTitle}</Text>
          <Text style={styles.projectDescription} numberOfLines={3}>
            {item.content}
          </Text>

          <Text style={styles.sectionLabel}>Key Skills:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.skillsRow}>
            {item.jobListing.requirements.map((req, idx) => (
              <Chip key={idx} style={styles.skillChip} textStyle={styles.skillChipText}>
                {req}
              </Chip>
            ))}
          </ScrollView>

          <View style={styles.cardFooter}>
            <Text style={styles.applicantText}>
              🔥 {item.jobListing.applicantCount} applicant(s)
            </Text>
            <Button
              mode="contained"
              onPress={() => handleOpenApplyModal(item)}
              style={styles.applyButton}
              labelStyle={styles.applyButtonText}
            >
              Apply
            </Button>
          </View>
        </Card.Content>
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Project Hub</Text>
        <Text style={styles.headerSubtitle}>Co-found projects, find teams, work together</Text>
      </View>

      {isLoading && !isRefreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6200ee" />
          <Text style={styles.loadingText}>Fetching available teams...</Text>
        </View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          renderItem={renderHorizontalProjectCard}
          contentContainerStyle={styles.listContent}
          onRefresh={() => fetchJobListings(true)}
          refreshing={isRefreshing}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No project listings currently open.</Text>
            </View>
          }
        />
      )}

      <Modal
        animationType="slide"
        transparent={true}
        visible={isModalVisible}
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Join Project Team</Text>
            {selectedJob && (
              <View style={styles.jobBrief}>
                <Text style={styles.briefRole}>{selectedJob.jobListing.roleTitle}</Text>
                <Text style={styles.briefProject}>Project: {selectedJob.title}</Text>
              </View>
            )}

            <Text style={styles.inputLabel}>Resume / Portfolio Link *</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g., https://github.com/username or Drive URL"
              placeholderTextColor="#999"
              value={resumeUrl}
              onChangeText={setResumeUrl}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.inputLabel}>Quick Pitch (Cover Letter)</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              placeholder="Explain briefly why you are a good fit..."
              placeholderTextColor="#999"
              value={coverLetter}
              onChangeText={setCoverLetter}
              multiline
              numberOfLines={4}
            />

            <View style={styles.modalActions}>
              <Button
                mode="outlined"
                onPress={handleCloseModal}
                style={styles.modalCancel}
                textColor="#6200ee"
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                mode="contained"
                onPress={handleSubmitApplication}
                style={styles.modalSubmit}
                loading={submitting}
                disabled={submitting}
              >
                Submit
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5fa' },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#1a1a1a' },
  headerSubtitle: { fontSize: 13, color: '#666666', marginTop: 4 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#666666', fontSize: 15 },
  listContent: { padding: 16, paddingBottom: 32 },
  projectCard: {
    marginBottom: 16,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  cardContent: { padding: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  authorRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: { backgroundColor: '#6200ee' },
  authorDetails: { marginLeft: 10 },
  authorName: { fontSize: 14, fontWeight: '600', color: '#333333' },
  timeText: { fontSize: 11, color: '#888888', marginTop: 2 },
  compensationChip: { backgroundColor: '#e6f7ff', borderRadius: 8 },
  compensationText: { color: '#0050b3', fontWeight: '700', fontSize: 11 },
  projectTitle: { fontSize: 18, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 4 },
  roleTitle: { fontSize: 15, fontWeight: '600', color: '#6200ee', marginBottom: 8 },
  projectDescription: { fontSize: 14, color: '#555555', lineHeight: 20, marginBottom: 12 },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: '#666666', textTransform: 'uppercase', marginBottom: 6 },
  skillsRow: { flexDirection: 'row', marginBottom: 16 },
  skillChip: { marginRight: 6, backgroundColor: '#f0f0f5', height: 28, justifyContent: 'center' },
  skillChipText: { fontSize: 11, color: '#44444b' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f5',
    paddingTop: 12,
  },
  applicantText: { fontSize: 13, color: '#ff4d4f', fontWeight: '600' },
  applyButton: { backgroundColor: '#6200ee', borderRadius: 8 },
  applyButtonText: { color: '#ffffff', fontWeight: 'bold', fontSize: 13 },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 64 },
  emptyText: { color: '#999999', fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContainer: { width: '100%', backgroundColor: '#ffffff', borderRadius: 16, padding: 20, elevation: 5 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 14 },
  jobBrief: { backgroundColor: '#f8f8fc', padding: 12, borderRadius: 8, marginBottom: 16 },
  briefRole: { fontSize: 15, fontWeight: 'bold', color: '#6200ee' },
  briefProject: { fontSize: 13, color: '#555555', marginTop: 2 },
  inputLabel: { fontSize: 13, fontWeight: '600', color: '#444444', marginBottom: 6 },
  textInput: {
    borderWidth: 1,
    borderColor: '#d9d9d9',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: '#333333',
    marginBottom: 16,
    backgroundColor: '#fafafa',
  },
  textArea: { height: 100, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end' },
  modalCancel: { marginRight: 10, borderColor: '#6200ee' },
  modalSubmit: { backgroundColor: '#6200ee' },
});

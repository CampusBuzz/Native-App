import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, FlatList } from 'react-native';
import { useFeed, Post, PollOption } from '@/context/FeedContext';
import { Card, Avatar, Badge, ActivityIndicator, IconButton } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function FeedScreen() {
  const {
    professionalFeed,
    anonymousFeed,
    isLoading,
    isRefreshing,
    fetchFeed,
    upvotePost,
    voteInPoll,
  } = useFeed();

  const [activeTab, setActiveTab] = useState<'professional' | 'anonymous'>('professional');
  const [sortBy, setSortBy] = useState<'NEW' | 'HOT'>('NEW');
  const [expandedPosts, setExpandedPosts] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    fetchFeed(activeTab, sortBy, true);
  }, [activeTab, sortBy]);

  const toggleExpand = (postId: string) => {
    setExpandedPosts((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const handleVote = async (postId: string, optionId: string) => {
    await voteInPoll(postId, optionId, activeTab);
  };

  const renderPoll = (post: Post) => {
    if (!post.poll) return null;

    const totalVotes = post.poll.options.reduce((sum, opt) => sum + opt.voteCount, 0);
    const hasVoted = post.poll.options.some((opt) => opt.userVoted);

    return (
      <View style={styles.pollContainer}>
        <Text style={styles.pollQuestion}>{post.poll.question}</Text>
        {post.poll.options.map((option: PollOption) => {
          const percentage = totalVotes > 0 ? Math.round((option.voteCount / totalVotes) * 100) : 0;
          return (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.pollOptionButton,
                option.userVoted && styles.pollOptionVoted,
              ]}
              disabled={hasVoted}
              onPress={() => handleVote(post.id, option.id)}
            >
              {hasVoted ? (
                <View style={styles.pollResultsWrapper}>
                  <View style={[styles.pollProgressFill, { width: `${percentage}%` }]} />
                  <View style={styles.pollTextRow}>
                    <Text style={[styles.pollOptionText, option.userVoted && styles.boldText]}>
                      {option.text}
                    </Text>
                    <Text style={styles.pollPercentText}>{percentage}% ({option.voteCount})</Text>
                  </View>
                </View>
              ) : (
                <Text style={styles.pollOptionText}>{option.text}</Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const renderPostCard = ({ item }: { item: Post }) => {
    const isExpanded = expandedPosts[item.id] || false;
    const contentLimit = 150;
    const shouldTruncate = item.content.length > contentLimit;
    const displayContent = shouldTruncate && !isExpanded
      ? `${item.content.substring(0, contentLimit)}...`
      : item.content;

    const authorName = item.isAnonymous ? 'Anonymous Buzz' : (item.author?.profile?.fullName || 'Campus Member');
    const avatarInitials = authorName.substring(0, 2).toUpperCase();

    return (
      <Card style={styles.postCard}>
        <Card.Title
          title={authorName}
          subtitle={item.isAnonymous ? 'Decentralized Feed' : item.author?.email}
          left={(props) => (
            <Avatar.Text
              {...props}
              label={avatarInitials}
              style={[
                styles.avatar,
                { backgroundColor: item.isAnonymous ? '#333333' : '#6200ee' }
              ]}
              color="#ffffff"
            />
          )}
          right={() => (
            <Badge style={[styles.categoryBadge, { backgroundColor: getCategoryColor(item.category) }]}>
              {item.category}
            </Badge>
          )}
        />
        <Card.Content>
          <Text style={styles.postTitle}>{item.title}</Text>
          <Text style={styles.postContent}>{displayContent}</Text>
          {shouldTruncate && (
            <TouchableOpacity onPress={() => toggleExpand(item.id)}>
              <Text style={styles.readMoreText}>{isExpanded ? 'Show Less' : 'Read More'}</Text>
            </TouchableOpacity>
          )}
          {renderPoll(item)}
        </Card.Content>
        <Card.Actions style={styles.cardActions}>
          <View style={styles.actionButtonContainer}>
            <IconButton
              icon={item.isUpvoted ? 'thumb-up' : 'thumb-up-outline'}
              iconColor={item.isUpvoted ? '#6200ee' : '#666666'}
              size={20}
              onPress={() => upvotePost(item.id, activeTab)}
            />
            <Text style={styles.actionCount}>{item.upvoteCount}</Text>
          </View>
          <View style={styles.actionButtonContainer}>
            <IconButton icon="comment-outline" iconColor="#666666" size={20} onPress={() => {}} />
            <Text style={styles.actionCount}>{item.commentCount}</Text>
          </View>
          <IconButton icon="share-variant-outline" iconColor="#666666" size={20} onPress={() => {}} />
        </Card.Actions>
      </Card>
    );
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'NEWS': return '#e91e63';
      case 'DISCUSSION': return '#00bcd4';
      case 'SHOWCASE': return '#4caf50';
      case 'JOB_ALERT': return '#ff9800';
      default: return '#9e9e9e';
    }
  };

  const feedData = activeTab === 'professional' ? professionalFeed : anonymousFeed;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>CampusBuzz</Text>
        <View style={styles.sortingRow}>
          <TouchableOpacity
            style={[styles.sortButton, sortBy === 'NEW' && styles.sortButtonActive]}
            onPress={() => setSortBy('NEW')}
          >
            <Text style={[styles.sortButtonText, sortBy === 'NEW' && styles.sortButtonTextActive]}>New</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sortButton, sortBy === 'HOT' && styles.sortButtonActive]}
            onPress={() => setSortBy('HOT')}
          >
            <Text style={[styles.sortButtonText, sortBy === 'HOT' && styles.sortButtonTextActive]}>Hot</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'professional' && styles.tabButtonActive]}
          onPress={() => setActiveTab('professional')}
        >
          <Text style={[styles.tabText, activeTab === 'professional' && styles.tabTextActive]}>Professional</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'anonymous' && styles.tabButtonActive]}
          onPress={() => setActiveTab('anonymous')}
        >
          <Text style={[styles.tabText, activeTab === 'anonymous' && styles.tabTextActive]}>Anonymous</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={feedData}
        keyExtractor={(item) => item.id}
        renderItem={renderPostCard}
        contentContainerStyle={styles.listContent}
        onRefresh={() => fetchFeed(activeTab, sortBy, true)}
        refreshing={isRefreshing}
        onEndReached={() => fetchFeed(activeTab, sortBy, false)}
        onEndReachedThreshold={0.2}
        ListFooterComponent={
          isLoading && !isRefreshing ? (
            <ActivityIndicator style={styles.loadingFooter} color="#6200ee" />
          ) : null
        }
        ListEmptyComponent={
          !isLoading ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No posts available in this feed.</Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5fa' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#1a1a1a' },
  sortingRow: { flexDirection: 'row', backgroundColor: '#f0f0f5', borderRadius: 8, padding: 2 },
  sortButton: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  sortButtonActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sortButtonText: { fontSize: 12, color: '#666666', fontWeight: '600' },
  sortButtonTextActive: { color: '#6200ee' },
  tabContainer: { flexDirection: 'row', backgroundColor: '#ffffff', paddingBottom: 2 },
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabButtonActive: { borderBottomColor: '#6200ee' },
  tabText: { fontSize: 15, fontWeight: '600', color: '#666666' },
  tabTextActive: { color: '#6200ee' },
  listContent: { padding: 12, paddingBottom: 24 },
  postCard: { marginBottom: 12, backgroundColor: '#ffffff', borderRadius: 12, elevation: 2 },
  avatar: { justifyContent: 'center', alignItems: 'center' },
  categoryBadge: { marginRight: 12, fontSize: 10, color: '#ffffff', fontWeight: 'bold', paddingHorizontal: 8 },
  postTitle: { fontSize: 17, fontWeight: '700', color: '#1a1a1a', marginTop: 8, marginBottom: 6 },
  postContent: { fontSize: 14, color: '#444444', lineHeight: 20 },
  readMoreText: { color: '#6200ee', fontWeight: '600', fontSize: 14, marginTop: 4 },
  cardActions: { justifyContent: 'flex-start', borderTopWidth: 1, borderTopColor: '#f0f0f2', paddingHorizontal: 8 },
  actionButtonContainer: { flexDirection: 'row', alignItems: 'center', marginRight: 16 },
  actionCount: { fontSize: 13, color: '#666666', marginLeft: -4 },
  pollContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f9f9fc',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e8e8ed',
  },
  pollQuestion: { fontSize: 15, fontWeight: '600', color: '#1a1a1a', marginBottom: 10 },
  pollOptionButton: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e0e0eb',
  },
  pollOptionVoted: { borderColor: '#6200ee' },
  pollOptionText: { fontSize: 14, color: '#333333' },
  boldText: { fontWeight: 'bold', color: '#6200ee' },
  pollResultsWrapper: { position: 'relative', height: 20, justifyContent: 'center' },
  pollProgressFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#e6e6ff', borderRadius: 4 },
  pollTextRow: { flexDirection: 'row', justifyContent: 'space-between', zIndex: 1, paddingHorizontal: 4 },
  pollPercentText: { fontSize: 12, color: '#666666', fontWeight: '600' },
  loadingFooter: { marginVertical: 16 },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 64 },
  emptyText: { color: '#999999', fontSize: 15 },
});
